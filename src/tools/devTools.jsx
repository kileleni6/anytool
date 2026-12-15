import { useEffect, useRef, useState } from 'react'
import { downloadText, formatBytes, sha256Hex } from '../lib/codec.js'
import { getSessionText } from '../lib/session.js'
import { Check, Field, FileButton, Ghost, Notice, Primary, Row, Secondary, Slider, Stat, Studio, Tabs, TextBox, useCopy, useNow } from './kit.jsx'

const WORDS = 'amber apple apricot atlas bacon bagel birch cedar cedar cider coral delta ember fennel flint frost ginger honey ivory juniper kernel lemon maple nectar olive paprika pebble quartz raven river saffron cedar thyme umber violet willow yarrow zebra acorn anchor apple basin breeze candle canyon clover comet crystal daisy ember falcon garden harbor island jasmine kettle lantern meadow needle ocean pebble quartz raven silver timber violet willow'.split(/\s+/)

export function JwtTool() {
  const [token, setToken] = useState('eyJhbGciOiJub25lIn0.eyJzdWIiOiJsb2NhbCIsIm5hbWUiOiJKZWxseUtpdCIsImV4cCI6MTk5OTk5OTk5OX0.')
  const parts = token.trim().split('.')
  let header = ''
  let payload = ''
  let error = ''
  try {
    header = JSON.stringify(JSON.parse(decodeB64Url(parts[0] || '')), null, 2)
    payload = JSON.stringify(JSON.parse(decodeB64Url(parts[1] || '')), null, 2)
  } catch (err) {
    error = 'Could not decode this token. Paste a header.payload.signature string.'
  }
  const claims = error ? null : JSON.parse(payload)
  const exp = claims?.exp ? new Date(claims.exp * 1000) : null
  return (
    <Studio
      side={
        <>
          <Stat label="Algorithm" value={error ? '—' : JSON.parse(header).alg || '—'} />
          <Stat label="Expires" value={exp ? exp.toLocaleString() : 'none'} tone={exp && exp < new Date() ? 'bad' : 'ok'} />
          <Notice>Signature is not verified. This only decodes the JSON.</Notice>
        </>
      }
    >
      <TextBox value={token} onChange={setToken} rows={5} placeholder="Paste a JWT" />
      {error ? <Notice tone="bad">{error}</Notice> : (
        <div className="two" style={{ marginTop: 10 }}>
          <div><b>Header</b><pre className="hex">{header}</pre></div>
          <div><b>Payload</b><pre className="hex">{payload}</pre></div>
        </div>
      )}
    </Studio>
  )
}

function decodeB64Url(value) {
  const pad = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = pad + '='.repeat((4 - (pad.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function EncodeTool({ tool }) {
  const [mode, setMode] = useState(initialEncode(tool.slug))
  const [text, setText] = useState(() => getSessionText() || 'hello from anytool')
  let error = ''
  let output = ''
  try {
    output = convert(mode, text)
  } catch (err) {
    error = err.message
  }
  const copy = useCopy(output)
  return (
    <Studio
      toolbar={<Tabs value={mode} onChange={setMode} options={['base64', 'base64url', 'url', 'html', 'html-decode', 'hex', 'rot13'].map((id) => ({ id, label: id }))} />}
      side={<><Primary onClick={copy}>Copy</Primary><Secondary onClick={() => setText(output)}>Swap into input</Secondary>{error && <Notice tone="bad">{error}</Notice>}</>}
    >
      <TextBox value={text} onChange={setText} rows={8} />
      <div style={{ height: 8 }} />
      <TextBox value={output} onChange={() => {}} rows={8} />
    </Studio>
  )
}

function initialEncode(slug) {
  if (slug.includes('url')) return 'url'
  if (slug.includes('html-decode')) return 'html-decode'
  if (slug.includes('html')) return 'html'
  if (slug.includes('hex')) return 'hex'
  if (slug.includes('rot13')) return 'rot13'
  return 'base64'
}

function convert(mode, text) {
  if (mode === 'base64') return btoa(unescape(encodeURIComponent(text)))
  if (mode === 'base64url') return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  if (mode === 'url') return encodeURIComponent(text)
  if (mode === 'html') return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
  if (mode === 'html-decode') { const el = document.createElement('textarea'); el.innerHTML = text; return el.value }
  if (mode === 'hex') return [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, '0')).join(' ')
  if (mode === 'rot13') return text.replace(/[a-z]/gi, (ch) => {
    const base = ch <= 'Z' ? 65 : 97
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base)
  })
  return text
}

export function RegexTool() {
  const [pattern, setPattern] = useState('\\b[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}\\b')
  const [flags, setFlags] = useState('gi')
  const [text, setText] = useState('Mail local@example.com or dev@jelly.test today.')
  let regex
  let error = ''
  try { regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g') } catch (err) { error = err.message }
  const matches = []
  if (regex && text) {
    for (const match of text.matchAll(regex)) {
      matches.push({ text: match[0], index: match.index, groups: match.slice(1) })
      if (matches.length > 200) break
    }
  }
  const highlighted = []
  if (!error) {
    let cursor = 0
    matches.forEach((match, i) => {
      highlighted.push(text.slice(cursor, match.index))
      highlighted.push(<mark key={i} className="mark-hit">{match.text}</mark>)
      cursor = match.index + match.text.length
    })
    highlighted.push(text.slice(cursor))
  }
  return (
    <Studio side={<><Field label="Flags"><input value={flags} onChange={(e) => setFlags(e.target.value)} /></Field><Stat label="Matches" value={String(matches.length)} tone={error ? 'bad' : 'ok'} />{error && <Notice tone="bad">{error}</Notice>}</>}>
      <Field label="Pattern"><input className="line" value={pattern} onChange={(e) => setPattern(e.target.value)} /></Field>
      <div style={{ height: 8 }} />
      <div className="md" style={{ minHeight: 80, fontFamily: 'var(--mono)' }}>{highlighted}</div>
      <div style={{ height: 8 }} />
      <TextBox value={text} onChange={setText} rows={8} />
      {matches.length > 0 && <pre className="hex">{matches.map((m, i) => `${i + 1}. ${m.text}${m.groups.length ? `  groups: ${m.groups.join(', ')}` : ''}`).join('\n')}</pre>}
    </Studio>
  )
}

export function UuidTool() {
  const [count, setCount] = useState(8)
  const [list, setList] = useState(() => makeIds(8))
  const copy = useCopy(list.join('\n'))
  return (
    <Studio side={<><Slider label="Count" min={1} max={50} value={count} onChange={setCount} /><Primary onClick={() => setList(makeIds(count))}>Generate</Primary><Secondary onClick={copy}>Copy</Secondary></>}>
      <TextBox value={list.join('\n')} onChange={() => {}} />
    </Studio>
  )
}

function makeIds(count) {
  return Array.from({ length: count }, () => crypto.randomUUID())
}

export function HashTool() {
  const [text, setText] = useState(() => getSessionText() || 'local file')
  const [alg, setAlg] = useState('SHA-256')
  const [hex, setHex] = useState('')
  const [fileName, setFileName] = useState('')
  const fileBytes = useRef(null)
  useEffect(() => {
    let live = true
    const data = fileBytes.current || new TextEncoder().encode(text)
    crypto.subtle.digest(alg, data).then((buf) => {
      if (live) setHex([...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''))
    })
    return () => { live = false }
  }, [text, alg, fileName])
  async function hashFile(file) {
    fileBytes.current = new Uint8Array(await file.arrayBuffer())
    setFileName(file.name)
  }
  return (
    <Studio side={<><Tabs value={alg} onChange={setAlg} options={['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map((id) => ({ id, label: id.replace('SHA-', '') }))} /><FileButton onFiles={(files) => hashFile(files[0])}>Hash file</FileButton><Secondary onClick={() => navigator.clipboard.writeText(hex)}>Copy</Secondary></>}>
      <TextBox value={text} onChange={(value) => { fileBytes.current = null; setFileName(''); setText(value) }} rows={6} />
      {fileName && <p className="muted">File: {fileName}</p>}
      <p className="out">{hex}</p>
    </Studio>
  )
}

export function PasswordTool({ tool }) {
  const phrase = /passphrase|dice/.test(tool.slug)
  const pin = /pin/.test(tool.slug)
  const [length, setLength] = useState(pin ? 6 : phrase ? 6 : 20)
  const [upper, setUpper] = useState(true)
  const [lower, setLower] = useState(true)
  const [digit, setDigit] = useState(true)
  const [symbol, setSymbol] = useState(!pin)
  const [value, setValue] = useState('')
  function generate() {
    if (phrase) {
      const buf = new Uint32Array(length)
      crypto.getRandomValues(buf)
      setValue([...buf].map((n) => WORDS[n % WORDS.length]).join('-'))
      return
    }
    const alphabet = (lower ? 'abcdefghijkmnopqrstuvwxyz' : '') + (upper && !pin ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : '') + (digit || pin ? '23456789' : '') + (symbol && !pin ? '!@#$%^&*-_=+?' : '')
    const source = alphabet || 'abcdefghijkmnopqrstuvwxyz'
    const buf = new Uint32Array(length)
    crypto.getRandomValues(buf)
    setValue([...buf].map((n) => source[n % source.length]).join(''))
  }
  useEffect(() => { generate() }, [])
  return (
    <Studio side={
      <>
        <Slider label={phrase ? 'Words' : 'Length'} min={phrase ? 3 : 4} max={phrase ? 12 : 64} value={length} onChange={setLength} />
        {!phrase && !pin && <><Check label="Uppercase" checked={upper} onChange={setUpper} /><Check label="Lowercase" checked={lower} onChange={setLower} /><Check label="Numbers" checked={digit} onChange={setDigit} /><Check label="Symbols" checked={symbol} onChange={setSymbol} /></>}
        <Primary onClick={generate}>Generate</Primary>
        <Secondary onClick={() => navigator.clipboard.writeText(value)}>Copy</Secondary>
      </>
    }>
      <p className="out" style={{ fontSize: 22 }}>{value}</p>
      <Notice>Generated with crypto.getRandomValues. It never leaves this tab.</Notice>
    </Studio>
  )
}

function base32ToBytes(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = secret.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '')
  let bits = ''
  for (const ch of clean) {
    const val = alphabet.indexOf(ch)
    if (val < 0) throw new Error('Secret must be base32')
    bits += val.toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  return new Uint8Array(bytes)
}

export function TotpTool() {
  const now = useNow(1000)
  const [secret, setSecret] = useState('JBSWY3DPEHPK3PXP')
  const [code, setCode] = useState('------')
  const [error, setError] = useState('')
  const left = 30 - (Math.floor(now / 1000) % 30)
  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const key = await crypto.subtle.importKey('raw', base32ToBytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
        const counter = Math.floor(now / 1000 / 30)
        const buf = new ArrayBuffer(8)
        new DataView(buf).setUint32(4, counter)
        const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf))
        const offset = sig.at(-1) & 15
        const bin = ((sig[offset] & 127) << 24) | (sig[offset + 1] << 16) | (sig[offset + 2] << 8) | sig[offset + 3]
        if (live) {
          setCode(String(bin % 1_000_000).padStart(6, '0'))
          setError('')
        }
      } catch (err) {
        if (live) setError(err.message)
      }
    })()
    return () => { live = false }
  }, [secret, Math.floor(now / 30000)])
  return (
    <Studio side={<Field label="Base32 secret"><input value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>}>
      <p className="out" style={{ fontSize: 40, letterSpacing: 6 }}>{code}</p>
      <p className="muted">Refreshes in {left}s · HMAC-SHA1 · 30 second step</p>
      {error && <Notice tone="bad">{error}</Notice>}
    </Studio>
  )
}

async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export function AesTool() {
  const [password, setPassword] = useState('')
  const [text, setText] = useState('notes that should stay on this device')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  async function encrypt() {
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16))
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const key = await deriveKey(password, salt)
      const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)))
      setOutput(JSON.stringify({ v: 1, salt: btoa(String.fromCharCode(...salt)), iv: btoa(String.fromCharCode(...iv)), data: btoa(String.fromCharCode(...cipher)) }))
      setError('')
    } catch (err) { setError(err.message) }
  }
  async function decrypt() {
    try {
      const packed = JSON.parse(text)
      const salt = Uint8Array.from(atob(packed.salt), (c) => c.charCodeAt(0))
      const iv = Uint8Array.from(atob(packed.iv), (c) => c.charCodeAt(0))
      const data = Uint8Array.from(atob(packed.data), (c) => c.charCodeAt(0))
      const key = await deriveKey(password, salt)
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
      setOutput(new TextDecoder().decode(plain))
      setError('')
    } catch (err) { setError('Could not decrypt. Check the passphrase and payload.') }
  }
  return (
    <Studio side={<><Field label="Passphrase"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field><Primary onClick={encrypt}>Encrypt</Primary><Secondary onClick={decrypt}>Decrypt</Secondary><Ghost onClick={() => downloadText('secret.jk.json', output, 'application/json')}>Download</Ghost>{error && <Notice tone="bad">{error}</Notice>}</>}>
      <TextBox value={text} onChange={setText} rows={8} />
      <TextBox value={output} onChange={setOutput} rows={8} />
    </Studio>
  )
}

export function HttpTool() {
  const [method, setMethod] = useState('GET')
  const [url, setUrl] = useState('https://httpbingo.org/get')
  const [body, setBody] = useState('')
  const [status, setStatus] = useState('Ready')
  const [result, setResult] = useState('')
  async function send() {
    const started = performance.now()
    try {
      const response = await fetch(url, { method, body: method === 'GET' || method === 'HEAD' ? undefined : body, headers: body ? { 'Content-Type': 'application/json' } : {} })
      const text = await response.text()
      setStatus(`${response.status} ${response.statusText} · ${Math.round(performance.now() - started)} ms`)
      setResult(text.slice(0, 20000))
    } catch (err) {
      setStatus('Failed')
      setResult(err.message + '\n\nThe browser blocked this request or the host is unreachable. CORS applies.')
    }
  }
  return (
    <Studio side={<><Field label="Method"><select value={method} onChange={(e) => setMethod(e.target.value)}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((item) => <option key={item}>{item}</option>)}</select></Field><Primary onClick={send}>Send</Primary><Stat label="Status" value={status} /></>}>
      <Field label="URL"><input className="line" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
      <div style={{ height: 8 }} />
      <TextBox value={body} onChange={setBody} rows={6} placeholder="Request body" />
      <pre className="hex">{result}</pre>
    </Studio>
  )
}

export function DiffTool() {
  const [left, setLeft] = useState('alpha\nbeta\ngamma')
  const [right, setRight] = useState('alpha\nbeta\ndelta\ngamma')
  const rows = diffLines(left, right)
  return (
    <Studio side={<Stat label="Changes" value={String(rows.filter((row) => row.kind !== ' ').length)} />}>
      <div className="two">
        <TextBox value={left} onChange={setLeft} rows={14} />
        <TextBox value={right} onChange={setRight} rows={14} />
      </div>
      <pre className="hex">{rows.map((row) => `${row.kind} ${row.text}`).join('\n')}</pre>
    </Studio>
  )
}

function diffLines(a, b) {
  const A = a.split('\n')
  const B = b.split('\n')
  if (A.length > 180 || B.length > 180) {
    const n = Math.max(A.length, B.length)
    return Array.from({ length: n }, (_, i) => ({ kind: A[i] === B[i] ? ' ' : A[i] == null ? '+' : B[i] == null ? '-' : '~', text: A[i] === B[i] ? A[i] : `${A[i] ?? ''} → ${B[i] ?? ''}` }))
  }
  const dp = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1))
  for (let i = A.length - 1; i >= 0; i--) {
    for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  }
  const out = []
  let i = 0
  let j = 0
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { out.push({ kind: ' ', text: A[i] }); i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ kind: '-', text: A[i] }); i++ }
    else { out.push({ kind: '+', text: B[j] }); j++ }
  }
  while (i < A.length) out.push({ kind: '-', text: A[i++] })
  while (j < B.length) out.push({ kind: '+', text: B[j++] })
  return out
}

export function ExtraTool({ tool }) {
  const slug = tool.slug
  if (/key-pair|ssh-key|rsa-key/.test(slug)) return <KeyTool slug={slug} />
  if (/mock-data/.test(slug)) return <MockDataTool />
  if (/unicode-inspector/.test(slug)) return <UnicodeInspector />
  if (/random-name/.test(slug)) return <RandomName />
  if (/font-pairing|font-inspector/.test(slug)) return <FontTool pairing={/pairing/.test(slug)} />
  if (/dxf-viewer/.test(slug)) return <DxfViewer />
  if (/html-playground/.test(slug)) return <Playground />
  if (/random-number|random-picker/.test(slug)) return <RandomTool picker={/picker/.test(slug)} />
  if (/week-number/.test(slug)) return <WeekNumber />
  if (/cidr|ip-range/.test(slug)) return <Cidr />
  if (/semver/.test(slug)) return <Semver />
  if (/gitignore|git-/.test(slug)) return <GitNotes slug={slug} />
  if (/javascript|playground/.test(slug)) return <Playground />
  if (/browser-info/.test(slug)) return <BrowserInfo />
  if (/keyboard/.test(slug)) return <Keyboard />
  if (/ascii/.test(slug)) return <Ascii />
  if (/mime/.test(slug)) return <Mime />
  if (/conventional/.test(slug)) return <CommitMsg />
  return <Playground />
}

function KeyTool({ slug }) {
  const [output, setOutput] = useState('')
  async function generate() {
    const pair = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
    const pem = async (key, type) => { const raw = await crypto.subtle.exportKey(type, key); const b64 = btoa(String.fromCharCode(...new Uint8Array(raw))).match(/.{1,64}/g).join('\n'); return `-----BEGIN ${type === 'spki' ? 'PUBLIC KEY' : 'PRIVATE KEY'}-----\n${b64}\n-----END ${type === 'spki' ? 'PUBLIC KEY' : 'PRIVATE KEY'}-----` }
    setOutput(`${await pem(pair.publicKey, 'spki')}\n\n${await pem(pair.privateKey, 'pkcs8')}`)
  }
  return <Studio side={<><Primary onClick={generate}>Generate key pair</Primary><Notice>Generated locally with Web Crypto; private key never leaves this browser.</Notice></>}><TextBox value={output} onChange={setOutput} rows={18} placeholder={`Generate a ${slug.replaceAll('-', ' ')} securely.`} /></Studio>
}

function MockDataTool() { const [rows, setRows] = useState(10); const data = Array.from({ length: Math.max(1, Math.min(100, Number(rows) || 1)) }, (_, i) => ({ id: i + 1, name: `User ${i + 1}`, email: `user${i + 1}@example.com`, active: i % 2 === 0 })); return <Studio side={<Field label="Rows"><input type="number" value={rows} onChange={(e) => setRows(e.target.value)} /></Field>}><pre className="hex">{JSON.stringify(data, null, 2)}</pre></Studio> }
function UnicodeInspector() { const [text, setText] = useState('Anytool ✨'); return <Studio><TextBox value={text} onChange={setText} rows={6} /><pre className="hex">{[...text].map((c) => `${c}  U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join('\n')}</pre></Studio> }
function RandomName() { const first = ['Amina', 'Brian', 'Chao', 'Dalia', 'Ethan', 'Fatima', 'Grace', 'Hassan']; const last = ['Otieno', 'Mwangi', 'Kim', 'Patel', 'Smith', 'Garcia', 'Khan']; const [name, setName] = useState(''); return <Studio side={<Primary onClick={() => setName(`${first[Math.floor(Math.random() * first.length)]} ${last[Math.floor(Math.random() * last.length)]}`)}>Generate</Primary>}><p className="out">{name || '—'}</p></Studio> }
function FontTool({ pairing }) { return <Studio><div className="prose"><h2 style={{ fontFamily: 'Georgia' }}>{pairing ? 'Georgia + Inter' : 'Font Inspector'}</h2><p style={{ fontFamily: 'Inter, sans-serif' }}>{pairing ? 'A classic serif headline paired with a clean sans-serif body creates hierarchy and readability.' : 'Use the browser font inspector to preview the selected typeface.'}</p><pre className="hex">{pairing ? 'font-family: Georgia, serif;\nfont-family: Inter, sans-serif;' : 'font-size: 16px; line-height: 1.5;'}</pre></div></Studio> }
function DxfViewer() { const [text, setText] = useState(''); return <Studio side={<FileButton accept=".dxf,text/plain" onFiles={async ([file]) => setText(await file.text())}>Open DXF</FileButton>}><pre className="hex">{text ? text.slice(0, 12000) : 'Open a DXF file to inspect its entities and header.'}</pre></Studio> }

function RandomTool({ picker }) {
  const [min, setMin] = useState('1')
  const [max, setMax] = useState('100')
  const [items, setItems] = useState('red\nblue\ngreen')
  const [result, setResult] = useState('—')
  function run() {
    if (picker) {
      const values = items.split('\n').map((value) => value.trim()).filter(Boolean)
      setResult(values.length ? values[Math.floor(Math.random() * values.length)] : 'Add one item per line')
      return
    }
    const a = Math.ceil(Number(min)); const b = Math.floor(Number(max))
    setResult(Number.isFinite(a) && Number.isFinite(b) && b >= a ? String(Math.floor(Math.random() * (b - a + 1)) + a) : 'Invalid range')
  }
  return <Studio side={<Primary onClick={run}>Generate</Primary>}>
    {picker ? <TextBox value={items} onChange={setItems} rows={8} placeholder="One item per line" /> : <Row><Field label="Min"><input type="number" value={min} onChange={(e) => setMin(e.target.value)} /></Field><Field label="Max"><input type="number" value={max} onChange={(e) => setMax(e.target.value)} /></Field></Row>}
    <p className="out">{result}</p>
  </Studio>
}

function WeekNumber() {
  const [value, setValue] = useState(() => new Date().toISOString().slice(0, 10))
  const date = new Date(`${value}T00:00:00Z`)
  const thursday = new Date(date)
  thursday.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7))
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1))
  const week = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7)
  return <Studio><Field label="Date"><input type="date" value={value} onChange={(e) => setValue(e.target.value)} /></Field><p className="out">ISO week {Number.isNaN(date.getTime()) ? '—' : week}</p></Studio>
}

function Cidr() {
  const [ip, setIp] = useState('192.168.1.40')
  const [prefix, setPrefix] = useState(24)
  const addr = ip.split('.').reduce((acc, part) => (acc * 256 + Number(part)) >>> 0, 0)
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const network = (addr & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const fmt = (n) => [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join('.')
  const hosts = prefix >= 31 ? (prefix === 32 ? 1 : 2) : 2 ** (32 - prefix) - 2
  return (
    <Studio side={<Slider label="Prefix" min={0} max={32} value={prefix} onChange={setPrefix} suffix={` /${prefix}`} />}>
      <Field label="IPv4"><input className="line" value={ip} onChange={(e) => setIp(e.target.value)} /></Field>
      <div className="stats" style={{ marginTop: 12 }}>
        <Stat label="Network" value={fmt(network)} />
        <Stat label="Broadcast" value={fmt(broadcast)} />
        <Stat label="Mask" value={fmt(mask)} />
        <Stat label="Hosts" value={String(hosts)} />
      </div>
    </Studio>
  )
}

function Semver() {
  const [a, setA] = useState('1.4.0')
  const [b, setB] = useState('1.10.2')
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  let cmp = 0
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) { cmp = (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; break }
  return (
    <Studio side={<Stat label="Result" value={cmp === 0 ? 'equal' : cmp < 0 ? 'A < B' : 'A > B'} />}>
      <div className="two"><Field label="Version A"><input value={a} onChange={(e) => setA(e.target.value)} /></Field><Field label="Version B"><input value={b} onChange={(e) => setB(e.target.value)} /></Field></div>
    </Studio>
  )
}

function GitNotes({ slug }) {
  const text = slug.includes('branch')
    ? 'feature/local-toolbox'
    : slug.includes('commit')
      ? 'feat: add local pdf merge\n\nProcess files in the browser.'
      : 'node_modules/\ndist/\n.env\n.DS_Store\n*.log'
  const [value, setValue] = useState(text)
  return <Studio side={<Secondary onClick={() => navigator.clipboard.writeText(value)}>Copy</Secondary>}><TextBox value={value} onChange={setValue} /></Studio>
}

function Playground() {
  const [code, setCode] = useState("const tools = ['json', 'pdf']\nconsole.log(tools.join(', '))\ntools.length")
  const [out, setOut] = useState('')
  function run() {
    const logs = []
    try {
      const fn = new Function('console', `"use strict";\n${code}`)
      const result = fn({ log: (...args) => logs.push(args.map(String).join(' ')) })
      if (result !== undefined) logs.push(String(result))
      setOut(logs.join('\n') || 'Done')
    } catch (err) { setOut(err.message) }
  }
  return <Studio side={<Primary onClick={run}>Run</Primary>}><TextBox value={code} onChange={setCode} /><pre className="hex">{out}</pre></Studio>
}

function BrowserInfo() {
  const rows = [
    ['Language', navigator.language],
    ['Platform', navigator.platform],
    ['Cores', navigator.hardwareConcurrency || '—'],
    ['Screen', `${screen.width}×${screen.height}`],
    ['Pixel ratio', window.devicePixelRatio],
    ['Online', navigator.onLine ? 'yes' : 'no'],
    ['Agent', navigator.userAgent],
  ]
  return <div className="table-wrap"><table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{String(v)}</td></tr>)}</tbody></table></div>
}

function Keyboard() {
  const [last, setLast] = useState('Press any key')
  return <div className="card" tabIndex={0} onKeyDown={(e) => { e.preventDefault(); setLast(`${e.key} · code ${e.code}`) }}><h3>{last}</h3><p>Click here, then press a key. Nothing is recorded.</p></div>
}

function Ascii() {
  const rows = []
  for (let i = 32; i < 127; i++) rows.push([i, String.fromCharCode(i), i.toString(16)])
  return <div className="table-wrap"><table><thead><tr><th>Dec</th><th>Char</th><th>Hex</th></tr></thead><tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table></div>
}

function Mime() {
  const map = { png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf', json: 'application/json', csv: 'text/csv', zip: 'application/zip', svg: 'image/svg+xml', mp3: 'audio/mpeg', mp4: 'video/mp4', wasm: 'application/wasm' }
  const [ext, setExt] = useState('png')
  return <Studio side={<Stat label="Type" value={map[ext.replace('.', '')] || 'unknown'} />}><Field label="Extension"><input value={ext} onChange={(e) => setExt(e.target.value.toLowerCase())} /></Field></Studio>
}

function CommitMsg() {
  const [type, setType] = useState('feat')
  const [scope, setScope] = useState('tools')
  const [msg, setMsg] = useState('run pdf merge locally')
  const line = `${type}${scope ? `(${scope})` : ''}: ${msg}`
  return <Studio side={<Secondary onClick={() => navigator.clipboard.writeText(line)}>Copy</Secondary>}><Field label="Type"><select value={type} onChange={(e) => setType(e.target.value)}>{['feat', 'fix', 'docs', 'refactor', 'test', 'chore'].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Scope"><input value={scope} onChange={(e) => setScope(e.target.value)} /></Field><Field label="Summary"><input value={msg} onChange={(e) => setMsg(e.target.value)} /></Field><p className="out">{line}</p></Studio>
}

void sha256Hex
void formatBytes
void downloadText
