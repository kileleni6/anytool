import { useEffect, useMemo, useState } from 'react'
import { downloadBlob, downloadText, formatBytes, hexDump, sha256Hex, unzip, zipFiles } from '../lib/codec.js'
import { getSessionFile, getSessionFiles } from '../lib/session.js'
import { Field, FileButton, Notice, Primary, Row, Secondary, Studio, TextBox } from './kit.jsx'

export function ZipTool({ tool }) {
  const extract = /extract|browser|tool/.test(tool.slug) && !/create/.test(tool.slug)
  const [items, setItems] = useState([])
  const [note, setNote] = useState(extract ? 'Open a ZIP to list it locally.' : 'Add files, then download a ZIP.')
  const [picked, setPicked] = useState([])

  async function openZip(file) {
    try {
      const files = await unzip(new Uint8Array(await file.arrayBuffer()))
      setItems(files)
      setNote(`${files.length} files · ${formatBytes(file.size)}`)
    } catch (error) {
      setNote(error.message)
    }
  }

  async function build() {
    const entries = []
    for (const file of picked) entries.push({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })
    downloadBlob('archive.zip', await zipFiles(entries))
    setNote(`Packed ${entries.length} files`)
  }

  useEffect(() => {
    const file = getSessionFile()
    if (file && extract && /\.zip$/i.test(file.name)) openZip(file)
    if (!extract && getSessionFiles().length) setPicked(getSessionFiles())
  }, [extract])

  return (
    <Studio side={
      <>
        {extract ? <FileButton accept=".zip,application/zip" onFiles={(files) => openZip(files[0])}>Open ZIP</FileButton> : <FileButton multiple onFiles={setPicked}>Add files</FileButton>}
        {!extract && <Primary onClick={build} disabled={!picked.length}>Download ZIP</Primary>}
        <Notice>{note}</Notice>
      </>
    }>
      {extract ? (
        <div className="mini">
          {items.map((item) => (
            <button key={item.name} className="btn" type="button" onClick={() => downloadBlob(item.name.split('/').pop(), new Blob([item.data]))}>
              {item.name} · {formatBytes(item.data.length)}
            </button>
          ))}
        </div>
      ) : (
        <ul>{picked.map((file) => <li key={file.name}>{file.name} · {formatBytes(file.size)}</li>)}</ul>
      )}
    </Studio>
  )
}

export function PdfTool({ tool }) {
  const [files, setFiles] = useState([])
  const [range, setRange] = useState('1-')
  const [note, setNote] = useState('PDFs are rewritten in this tab with pdf-lib.')
  const [url, setUrl] = useState('')
  const mode = pdfMode(tool.slug)

  useEffect(() => {
    const staged = getSessionFiles().filter((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name))
    if (staged.length) setFiles(staged)
  }, [])

  async function run() {
    try {
      const { PDFDocument, degrees } = await import('pdf-lib')
      if (mode === 'images') {
        const doc = await PDFDocument.create()
        const images = files.filter((file) => file.type.startsWith('image/'))
        for (const file of images) {
          const bytes = await file.arrayBuffer()
          const image = /png/.test(file.type) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
          const page = doc.addPage([image.width, image.height])
          page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
        }
        return finish(await doc.save(), 'images.pdf')
      }
      if (!files.length) return setNote('Choose a PDF first.')
      if (mode === 'merge') {
        const out = await PDFDocument.create()
        for (const file of files) {
          const src = await PDFDocument.load(await file.arrayBuffer())
          const pages = await out.copyPages(src, src.getPageIndices())
          pages.forEach((page) => out.addPage(page))
        }
        return finish(await out.save(), 'merged.pdf')
      }
      const src = await PDFDocument.load(await files[0].arrayBuffer())
      const total = src.getPageCount()
      if (mode === 'view' || mode === 'compress') {
        const saved = await src.save()
        const blob = new Blob([saved], { type: 'application/pdf' })
        setUrl(URL.createObjectURL(blob))
        if (mode === 'compress') downloadBlob('rewritten.pdf', blob)
        setNote(`${total} pages · ${formatBytes(saved.length)} after rewrite`)
        return
      }
      const indexes = parseRange(range, total)
      if (mode === 'rotate') {
        indexes.forEach((index) => src.getPage(index).setRotation(degrees(((src.getPage(index).getRotation().angle || 0) + 90) % 360)))
        return finish(await src.save(), 'rotated.pdf')
      }
      const out = await PDFDocument.create()
      const keep = mode === 'delete' ? src.getPageIndices().filter((index) => !indexes.includes(index)) : indexes
      const pages = await out.copyPages(src, keep)
      pages.forEach((page) => out.addPage(page))
      return finish(await out.save(), 'pages.pdf')
    } catch (error) {
      setNote(error.message)
    }
  }

  function finish(bytes, name) {
    const blob = new Blob([bytes], { type: 'application/pdf' })
    setUrl(URL.createObjectURL(blob))
    downloadBlob(name, blob)
    setNote(`${name} · ${formatBytes(bytes.length)}`)
  }

  return (
    <Studio side={
      <>
        <FileButton accept={mode === 'images' ? 'image/*' : 'application/pdf'} multiple={mode === 'merge' || mode === 'images'} onFiles={setFiles}>{mode === 'images' ? 'Open images' : 'Open PDF'}</FileButton>
        {(mode === 'split' || mode === 'delete' || mode === 'rotate') && <Field label="Pages (1-3,5)"><input value={range} onChange={(e) => setRange(e.target.value)} /></Field>}
        <Primary onClick={run}>{mode === 'view' ? 'Open' : mode === 'merge' ? 'Merge' : mode === 'compress' ? 'Rewrite' : 'Run'}</Primary>
        <Notice>{note}</Notice>
        <ul>{files.map((file) => <li key={file.name + file.size}>{file.name}</li>)}</ul>
      </>
    }>
      {url ? <iframe title="PDF preview" src={url} style={{ width: '100%', height: 480, border: 0, borderRadius: 12, background: '#fff' }} /> : <p className="muted">The preview uses the browser’s PDF viewer after the file is processed locally.</p>}
    </Studio>
  )
}

function pdfMode(slug) {
  if (/merge/.test(slug)) return 'merge'
  if (/image/.test(slug)) return 'images'
  if (/split|extract/.test(slug)) return 'split'
  if (/delete/.test(slug)) return 'delete'
  if (/rotate/.test(slug)) return 'rotate'
  if (/compress|editor|studio|redact|watermark|number/.test(slug)) return 'compress'
  return 'view'
}

function parseRange(spec, total) {
  if (!spec || spec.trim() === '1-') return Array.from({ length: total }, (_, i) => i)
  const indexes = new Set()
  for (const part of spec.split(',')) {
    const bits = part.trim().split('-')
    const start = Number(bits[0])
    if (!start) continue
    const end = bits.length === 1 ? start : bits[1] === '' ? total : Number(bits[1])
    for (let n = start; n <= end; n++) if (n >= 1 && n <= total) indexes.add(n - 1)
  }
  return [...indexes]
}

export function QrTool({ tool }) {
  const [text, setText] = useState('https://anytool.local')
  const [ssid, setSsid] = useState('Home')
  const [password, setPassword] = useState('correct-horse')
  const [url, setUrl] = useState('')
  const payload = useMemo(() => {
    if (/wifi/.test(tool.slug)) return `WIFI:T:WPA;S:${ssid};P:${password};;`
    if (/vcard/.test(tool.slug)) return `BEGIN:VCARD\nVERSION:3.0\nFN:${escapeQrField(text)}\nEND:VCARD`
    return text
  }, [tool.slug, text, ssid, password])

  useEffect(() => {
    let live = true
    import('qrcode').then((mod) => (mod.default || mod).toDataURL(payload, { margin: 1, width: 320, color: { dark: '#2a2723', light: '#ffffff' } })).then((data) => { if (live) setUrl(data) })
    return () => { live = false }
  }, [payload])

  function download() {
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = 'qr.png'
    link.click()
  }

  return (
    <Studio side={
      <>
        {/wifi/.test(tool.slug) ? (
          <>
            <Field label="Network"><input value={ssid} onChange={(e) => setSsid(e.target.value)} /></Field>
            <Field label="Password"><input value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          </>
        ) : (
          <Field label={/vcard/.test(tool.slug) ? 'Name' : 'Text'}><input value={text} onChange={(e) => setText(e.target.value)} /></Field>
        )}
        {/barcode|ean|upc/.test(tool.slug) ? <Primary onClick={() => downloadSvg(tool.slug, text)}>Download SVG</Primary> : <Primary onClick={download}>Download PNG</Primary>}
        <Notice>The code is drawn locally. Nothing is sent to a QR server.</Notice>
      </>
    }>
      {/barcode|ean|upc/.test(tool.slug) ? <Barcode value={text || '123456789012'} format={tool.slug} /> : url && <img src={url} alt="QR code" width={320} height={320} />}
    </Studio>
  )
}

function escapeQrField(value) {
  return String(value).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n')
}

function downloadSvg(slug, value) {
  const svg = document.querySelector('[aria-label="Barcode"]')
  if (!svg) return
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  downloadBlob(`${slug}-${value || 'barcode'}.svg`, blob)
}

function Barcode({ value, format = 'barcode' }) {
  if (/ean|upc/.test(format)) return <RetailBarcode value={value} upc={/upc/.test(format)} />
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%'
  const patterns = ['000110100', '100100001', '001100001', '101100000', '000110001', '100110000', '001110000', '000100101', '100100100', '001100100', '100001001', '001001001', '101001000', '000011001', '100011000', '001011000', '000001101', '100001100', '001001100', '000011100', '100000011', '001000011', '101000010', '000010011', '100010010', '001010010', '000000111', '100000110', '001000110', '000010110', '110000001', '011000001', '111000000', '010010001', '110010000', '011010000', '010000101', '110000100', '011000100', '010010100', '010001001', '010000011', '110000010']
  const clean = value.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '')
  const star = '010010100'
  let bits = ''
  for (const ch of `*${clean}*`) bits += (ch === '*' ? star : patterns[alphabet.indexOf(ch)] || star) + '0'
  const width = bits.length
  return (
    <svg viewBox={`0 0 ${width} 80`} width="100%" height="120" role="img" aria-label="Barcode">
      {[...bits].map((bit, i) => bit === '1' ? <rect key={i} x={i} y="0" width="1" height="64" fill="#2a2723" /> : null)}
      <text x={width / 2} y="76" textAnchor="middle" fontSize="10" fontFamily="sans-serif">{clean}</text>
    </svg>
  )
}

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111']
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100']
const EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']
function RetailBarcode({ value, upc }) {
  let digits = String(value).replace(/\D/g, '').slice(0, upc ? 11 : 12).padEnd(upc ? 11 : 12, '0')
  const checksum = (digits.split('').reverse().reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 1 : 3), 0) * -1) % 10
  digits += String((10 + checksum) % 10)
  const data = upc ? `0${digits}` : digits
  const parity = EAN_PARITY[Number(data[0])]
  let bits = '101'
  for (let i = 1; i < 7; i++) bits += (parity[i - 1] === 'L' ? EAN_L : EAN_G)[Number(data[i])] 
  bits += '01010'
  for (let i = 7; i < 13; i++) bits += EAN_R[Number(data[i])]
  bits += '101'
  return <svg viewBox={`0 0 ${bits.length} 80`} width="100%" height="120" role="img" aria-label={upc ? 'UPC-A Barcode' : 'EAN-13 Barcode'}>{[...bits].map((bit, i) => bit === '1' && <rect key={i} x={i} y="0" width="1" height="64" fill="#2a2723" />)}<text x={bits.length / 2} y="76" textAnchor="middle" fontSize="10" fontFamily="sans-serif">{data}</text></svg>
}

export function InvoiceTool({ tool }) {
  const [from, setFrom] = useState('Studio North')
  const [to, setTo] = useState('Client')
  const [item, setItem] = useState(tool.name.replace(/generator/i, '').trim() || 'Service')
  const [amount, setAmount] = useState('480')
  const [currency, setCurrency] = useState('USD')
  const number = 'JK-1042'
  return (
    <Studio side={
      <>
        <Field label="From"><input value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Item"><input value={item} onChange={(e) => setItem(e.target.value)} /></Field>
        <Field label="Amount"><input value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Currency"><input value={currency} onChange={(e) => setCurrency(e.target.value)} /></Field>
        <Primary onClick={() => window.print()}>Print / Save PDF</Primary>
        <Notice>Use the browser print dialog and choose Save as PDF. No watermark is added.</Notice>
      </>
    }>
      <article className="invoice">
        <h2>{documentTitle(tool.slug)}</h2>
        <p>{number} · {new Date().toLocaleDateString()}</p>
        <p><b>From</b> {from}<br /><b>To</b> {to}</p>
        <table>
          <tbody>
            <tr><td>{item}</td><td style={{ textAlign: 'right' }}>{currency} {amount}</td></tr>
            <tr><td><b>Total</b></td><td style={{ textAlign: 'right' }}><b>{currency} {amount}</b></td></tr>
          </tbody>
        </table>
      </article>
    </Studio>
  )
}

function documentTitle(slug) {
  if (/receipt/.test(slug)) return 'Receipt'
  if (/quote/.test(slug)) return 'Quote'
  if (/purchase-order/.test(slug)) return 'Purchase Order'
  if (/packing-slip/.test(slug)) return 'Packing Slip'
  if (/expense-report/.test(slug)) return 'Expense Report'
  if (/credit-note/.test(slug)) return 'Credit Note'
  if (/proforma/.test(slug)) return 'Proforma Invoice'
  if (/bill-generator/.test(slug)) return 'Bill'
  return 'Invoice'
}

export function InspectorTool() {
  const [file, setFile] = useState(null)
  const [hex, setHex] = useState('')
  const [hash, setHash] = useState('')
  const [text, setText] = useState('')

  async function inspect(next) {
    setFile(next)
    const bytes = new Uint8Array(await next.arrayBuffer())
    setHex(hexDump(bytes, 256))
    setHash(await sha256Hex(bytes))
    if (next.type.startsWith('text/') || next.size < 100000) {
      try { setText(new TextDecoder().decode(bytes.slice(0, 4000))) } catch { setText('') }
    }
  }

  useEffect(() => {
    const staged = getSessionFile()
    if (staged) inspect(staged)
  }, [])

  return (
    <Studio side={
      <>
        <FileButton onFiles={(files) => inspect(files[0])}>Open file</FileButton>
        {file && <Secondary onClick={() => downloadBlob(file.name, file)}>Download copy</Secondary>}
        <Notice>Name, size, SHA-256, and the first bytes are computed here. The file is not uploaded.</Notice>
      </>
    }>
      {file ? (
        <>
          <div className="stats">
            <div className="stat"><strong>{file.name}</strong><span>Name</span></div>
            <div className="stat"><strong>{formatBytes(file.size)}</strong><span>{file.type || 'unknown type'}</span></div>
          </div>
          <p className="out">{hash}</p>
          <pre className="hex">{hex}</pre>
          {text && <TextBox value={text} onChange={setText} rows={8} />}
        </>
      ) : <p className="muted">Drop a file to inspect it.</p>}
    </Studio>
  )
}

void downloadText
