import { useEffect, useRef, useState } from 'react'
import { downloadBlob, formatBytes, zipFiles } from '../lib/codec.js'
import { getSessionFile, getSessionFiles } from '../lib/session.js'
import { Field, FileButton, Notice, Primary, Row, Secondary, Slider, Studio } from './kit.jsx'

const filters = {
  none: 'none',
  gray: 'grayscale(1)',
  sepia: 'sepia(1)',
  contrast: 'contrast(1.3)',
  bright: 'brightness(1.15)',
  hue: 'hue-rotate(25deg)',
  grain: 'contrast(1.1)',
}

export function ImageTool({ tool }) {
  const canvasRef = useRef(null)
  const imageRef = useRef(null)
  const batch = /batch/.test(tool.slug)
  const [width, setWidth] = useState(800)
  const [height, setHeight] = useState(600)
  const [lock, setLock] = useState(true)
  const [quality, setQuality] = useState(0.82)
  const [format, setFormat] = useState(/png/.test(tool.slug) ? 'image/png' : /jpe?g/.test(tool.slug) ? 'image/jpeg' : 'image/webp')
  const [filter, setFilter] = useState(initialFilter(tool.slug))
  const [caption, setCaption] = useState('Local')
  const [note, setNote] = useState('Drop an image. It stays in this tab.')
  const ratio = useRef(1)

  useEffect(() => {
    const files = batch ? getSessionFiles().filter((file) => file.type.startsWith('image/')) : []
    const file = getSessionFile()
    if (batch && files.length) load(files[0], true)
    else if (file?.type.startsWith('image/')) load(file)
  }, [batch])

  function load(file, silent) {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      imageRef.current = img
      ratio.current = img.width / img.height
      const preset = presetSize(tool.slug, img)
      setWidth(preset.w)
      setHeight(preset.h)
      paint(img, preset.w, preset.h)
      if (!silent) setNote(`${file.name} · ${img.width}×${img.height} · ${formatBytes(file.size)}`)
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  function paint(img, w, h) {
    const canvas = canvasRef.current
    if (!canvas || !img) return
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (filter === 'pixel') {
      const small = document.createElement('canvas')
      const step = 12
      small.width = Math.max(1, Math.round(w / step))
      small.height = Math.max(1, Math.round(h / step))
      small.getContext('2d').drawImage(img, 0, 0, small.width, small.height)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(small, 0, 0, w, h)
    } else {
      ctx.filter = filters[filter] || 'none'
      ctx.drawImage(img, 0, 0, w, h)
      ctx.filter = 'none'
    }
    if (filter === 'clear' || /white-background|remove-background|green-screen/.test(tool.slug)) punch(ctx, w, h, /green/.test(tool.slug))
    if (/caption|meme|watermark/.test(tool.slug) && caption) {
      ctx.fillStyle = 'rgba(0,0,0,.55)'
      ctx.fillRect(0, h - 56, w, 56)
      ctx.fillStyle = '#fff'
      ctx.font = '700 28px Inter, sans-serif'
      ctx.fillText(caption, 16, h - 20)
    }
    if (/circle|avatar|profile/.test(tool.slug)) {
      const copy = document.createElement('canvas')
      copy.width = w; copy.height = h
      copy.getContext('2d').drawImage(canvas, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(copy, 0, 0)
      ctx.restore()
    }
  }

  useEffect(() => {
    if (imageRef.current) paint(imageRef.current, width, height)
  }, [width, height, filter, format, caption])

  function setW(next) {
    setWidth(next)
    if (lock) setHeight(Math.max(1, Math.round(next / ratio.current)))
  }
  function setH(next) {
    setHeight(next)
    if (lock) setWidth(Math.max(1, Math.round(next * ratio.current)))
  }

  function save() {
    const canvas = canvasRef.current
    if (!canvas?.width) return
    const type = filter === 'clear' || /png|background|avatar/.test(tool.slug) ? 'image/png' : format
    canvas.toBlob((blob) => blob && downloadBlob(`anytool.${type.split('/')[1]}`, blob), type, quality)
  }

  async function saveBatch(list) {
    const entries = []
    for (const file of list) {
      const img = await fileToImage(file)
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, width / img.width)
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, format, quality))
      entries.push({ name: file.name.replace(/\.\w+$/, '') + '.' + format.split('/')[1], data: new Uint8Array(await blob.arrayBuffer()) })
    }
    downloadBlob('images.zip', await zipFiles(entries))
    setNote(`Zipped ${entries.length} images locally`)
  }

  return (
    <Studio
      side={
        <>
          <FileButton accept="image/*" multiple={batch} onFiles={(files) => (batch ? saveBatch(files) : load(files[0]))}>{batch ? 'Open images' : 'Open'}</FileButton>
          <Field label="Width"><input type="number" min={1} value={width} onChange={(e) => setW(Number(e.target.value))} /></Field>
          <Field label="Height"><input type="number" min={1} value={height} onChange={(e) => setH(Number(e.target.value))} /></Field>
          <label className="check"><input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /><span>Lock aspect ratio</span></label>
          <Slider label="Quality" min={0.4} max={1} step={0.01} value={quality} onChange={setQuality} />
          <Field label="Format">
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
            </select>
          </Field>
          <Field label="Look">
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="none">Original</option>
              <option value="gray">Grayscale</option>
              <option value="sepia">Sepia</option>
              <option value="contrast">Contrast</option>
              <option value="bright">Bright</option>
              <option value="hue">Hue</option>
              <option value="pixel">Pixel</option>
              <option value="clear">Knock out light background</option>
            </select>
          </Field>
          {/caption|meme|watermark/.test(tool.slug) && <Field label="Caption"><input value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>}
          <Row>
            <Primary onClick={save} disabled={batch}>Download</Primary>
            <Secondary onClick={() => imageRef.current && setW(imageRef.current.width)}>Reset size</Secondary>
          </Row>
          <Notice>{note}</Notice>
        </>
      }
    >
      <div className="canvas-wrap" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const files = [...e.dataTransfer.files]; if (batch) saveBatch(files); else load(files[0]) }}>
        <canvas ref={canvasRef} />
      </div>
    </Studio>
  )
}

function initialFilter(slug) {
  if (/sepia/.test(slug)) return 'sepia'
  if (/gray|grey/.test(slug)) return 'gray'
  if (/pixel/.test(slug)) return 'pixel'
  if (/background|green-screen/.test(slug)) return 'clear'
  if (/hue/.test(slug)) return 'hue'
  return 'none'
}

function presetSize(slug, img) {
  if (/favicon|app-icon/.test(slug)) return { w: 64, h: 64 }
  if (/instagram/.test(slug)) return { w: 1080, h: 1080 }
  if (/youtube|thumbnail/.test(slug)) return { w: 1280, h: 720 }
  if (/og-/.test(slug)) return { w: 1200, h: 630 }
  if (/avatar|profile|circle/.test(slug)) {
    const side = Math.min(img.width, img.height, 512)
    return { w: side, h: side }
  }
  return { w: img.width, h: img.height }
}

function punch(ctx, w, h, green) {
  const image = ctx.getImageData(0, 0, w, h)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const light = r > 242 && g > 242 && b > 242
    const screen = green && g > 140 && g > r + 40 && g > b + 40
    if (light || screen) data[i + 3] = 0
  }
  ctx.putImageData(image, 0, 0)
}

function fileToImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = reject
    img.src = url
  })
}
