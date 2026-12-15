import { DurableObject } from 'cloudflare:workers'

const MAX_BYTES = 50 * 1024 * 1024
const TTL_MS = 60 * 60 * 1000
const origin = (env) => env.PUBLIC_ORIGIN || 'https://anytool.kileleni.net'
const key = (job, suffix) => `jobs/${job}/${suffix}`
const newId = () => crypto.randomUUID().replaceAll('-', '')

function headers(request, env) {
  const requested = request.headers.get('Origin')
  return { 'Access-Control-Allow-Origin': requested === origin(env) ? requested : origin(env), 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Job-Token, X-Tool', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
}
function json(request, env, body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...headers(request, env), 'Content-Type': 'application/json' } }) }
async function status(env, job) { const object = await env.FILES.get(key(job, 'status')); return object ? object.json() : null }
function authorized(request, jobStatus) { return jobStatus && request.headers.get('X-Job-Token') === jobStatus.token && jobStatus.expiresAt > Date.now() }
function isOcr(tool) { return /ocr|pdf-to-text|image-to-text|pdf-extract/.test(tool) }
function isTranscription(tool) { return /transcrib|audio-to-text|speech-to-text/.test(tool) }
async function runAi(tool, input, env) {
  const bytes = [...new Uint8Array(await input.arrayBuffer())]
  if (isOcr(tool)) {
    const result = await env.AI.run(env.OCR_MODEL || '@cf/moondream/moondream3.1-9b-a2b', { image: bytes, prompt: 'Transcribe all visible text exactly. Return only the extracted text.' })
    return { body: JSON.stringify({ tool, text: result.response || result.text || result }), type: 'application/json' }
  }
  if (isTranscription(tool)) {
    const result = await env.AI.run(env.ASR_MODEL || '@cf/openai/whisper', { audio: bytes })
    return { body: JSON.stringify({ tool, text: result.text || result.transcription || result }), type: 'application/json' }
  }
  throw new Error(`No cloud processor configured for ${tool}; use the browser-local version or add a Container processor.`)
}
async function runContainer(tool, input, env, job) {
  const request = new Request('http://container/process', { method: 'POST', headers: { 'Content-Type': input.httpMetadata?.contentType || 'application/octet-stream', 'X-Tool': tool, 'X-Job': job }, body: input.body })
  return env.PROCESSOR.getByName('anytool-processor').fetch(request)
}

export class Processor extends DurableObject {
  async fetch(request) {
    const container = this.ctx.container
    if (!container.running) await container.start()
    const check = new Request('http://container/health')
    for (let i = 0; i < 20; i++) {
      try { const response = await container.getTcpPort(8080).fetch(check); if (response.ok) break } catch {}
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    return container.getTcpPort(8080).fetch(request)
  }
}

const defaultHandler = {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: headers(request, env) })
    const url = new URL(request.url)
    if (url.pathname === '/api/health') return json(request, env, { ok: true, service: 'anytool-api' })
    if (url.pathname === '/api/jobs' && request.method === 'POST') {
      const rate = await env.UPLOAD_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' })
      if (!rate.success) return json(request, env, { error: 'Too many jobs. Try again later.' }, 429)
      const size = Number(request.headers.get('Content-Length') || 0)
      if (size > MAX_BYTES) return json(request, env, { error: 'File exceeds 50 MB limit' }, 413)
      const job = newId(); const token = newId(); const expiresAt = Date.now() + TTL_MS
      await env.FILES.put(key(job, 'input'), request.body, { httpMetadata: { contentType: request.headers.get('Content-Type') || 'application/octet-stream' }, customMetadata: { expiresAt: String(expiresAt) } })
      await env.FILES.put(key(job, 'status'), JSON.stringify({ id: job, status: 'queued', expiresAt, token }), { customMetadata: { expiresAt: String(expiresAt) } })
      await env.JOBS.send({ id: job, tool: request.headers.get('X-Tool') || 'unknown' })
      return json(request, env, { id: job, token, status: 'queued', expiresAt }, 202)
    }
    const match = url.pathname.match(/^\/api\/jobs\/([^/]+)$/)
    if (match && request.method === 'GET') {
      const current = await status(env, match[1])
      if (!authorized(request, current)) return json(request, env, { error: 'Invalid or expired job token' }, 403)
      return json(request, env, current)
    }
    const result = url.pathname.match(/^\/api\/jobs\/([^/]+)\/result$/)
    if (result && request.method === 'GET') {
      const current = await status(env, result[1])
      if (!authorized(request, current) || current.status !== 'complete') return json(request, env, { error: 'Invalid token or result not ready' }, 403)
      const object = await env.FILES.get(key(result[1], 'result'))
      if (!object) return json(request, env, { error: 'Result not found' }, 404)
      return new Response(object.body, { headers: { ...headers(request, env), 'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'private, max-age=300' } })
    }
    return json(request, env, { error: 'Not found' }, 404)
  },
  async scheduled(_event, env) {
    const listed = await env.FILES.list({ prefix: 'jobs/' })
    for (const object of listed.objects) if (Number(object.customMetadata?.expiresAt || 0) < Date.now()) await env.FILES.delete(object.key)
  },
}

async function processQueue(batch, env) {
  for (const message of batch.messages) {
    try {
      const current = await status(env, message.body.id)
      if (!current || current.expiresAt <= Date.now()) { message.ack(); continue }
      await env.FILES.put(key(message.body.id, 'status'), JSON.stringify({ ...current, status: 'processing', progress: 25, tool: message.body.tool }), { customMetadata: { expiresAt: String(current.expiresAt) } })
      const input = await env.FILES.get(key(message.body.id, 'input'))
      if (!input) throw new Error('Input expired')
      const result = isOcr(message.body.tool) || isTranscription(message.body.tool) ? await runAi(message.body.tool, input, env) : await containerResult(message.body.tool, input, env, message.body.id)
      await env.FILES.put(key(message.body.id, 'result'), result.body, { httpMetadata: { contentType: result.type || 'application/octet-stream' }, customMetadata: { expiresAt: String(current.expiresAt) } })
      await env.FILES.put(key(message.body.id, 'status'), JSON.stringify({ ...current, status: 'complete', progress: 100, tool: message.body.tool, resultType: result.type }), { customMetadata: { expiresAt: String(current.expiresAt) } })
      message.ack()
    } catch (error) {
      const current = await status(env, message.body.id)
      if (current) await env.FILES.put(key(message.body.id, 'status'), JSON.stringify({ ...current, status: 'error', error: error.message }), { customMetadata: { expiresAt: String(current.expiresAt) } })
      message.retry()
    }
  }
}

async function containerResult(tool, input, env, job) {
  const response = await runContainer(tool, input, env, job)
  if (!response.ok) throw new Error(`Container processor failed (${response.status})`)
  return { body: await response.arrayBuffer(), type: response.headers.get('Content-Type') || 'application/octet-stream' }
}

export default Object.assign(defaultHandler, { queue: processQueue })
