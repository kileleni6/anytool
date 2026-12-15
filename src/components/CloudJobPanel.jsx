import { useEffect, useState } from 'react'
import { getJob, getJobResult, submitJob } from '../lib/server.js'

const heavy = /ocr|background|office|docx|pptx|video|audio|transcrib|pdf-to-(text|html|images)|images-to-pdf/i

export function isHeavyTool(slug) { return heavy.test(slug) }

export function CloudJobPanel({ tool }) {
  const [file, setFile] = useState(null)
  const [job, setJob] = useState(null)
  const [message, setMessage] = useState('Upload a file to process it on the Anytool Cloud Worker.')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!job) return undefined
    let stopped = false
    const poll = async () => {
      try {
        const next = await getJob(job.id, job.token)
        if (stopped) return
        setJob({ ...job, ...next })
        if (next.status === 'complete') { setBusy(false); setMessage('Processing complete. Your download is ready.'); return }
        if (next.status === 'error') { setBusy(false); setMessage(next.error || 'Processing failed.'); return }
        window.setTimeout(poll, 1200)
      } catch (error) { if (!stopped) { setBusy(false); setMessage(error.message) } }
    }
    poll()
    return () => { stopped = true }
  }, [job?.id])

  const start = async () => {
    if (!file) return setMessage('Choose a file first.')
    setBusy(true); setMessage('Uploading securely…')
    try { setJob(await submitJob(tool.slug, file)); setMessage('Queued.'); } catch (error) { setBusy(false); setMessage(error.message) }
  }
  const download = async () => {
    const blob = await getJobResult(job.id, job.token)
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `anytool-${tool.slug}-result`; a.click(); URL.revokeObjectURL(url)
  }
  return <section className="tool-panel">
    <h2>Cloud processing</h2>
    <p className="muted">{message}</p>
    <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} disabled={busy} />
    <div className="row" style={{ marginTop: 12 }}><button className="btn btn-primary" onClick={start} disabled={busy}>Start {tool.name}</button>{job?.status === 'complete' && <button className="btn btn-secondary" onClick={download}>Download result</button>}</div>
    {job && <progress max="100" value={job.progress || (job.status === 'complete' ? 100 : 20)} style={{ width: '100%', marginTop: 16 }} />}
  </section>
}
