import { useRef, useState } from 'react'
import { downloadBlob } from '../lib/codec.js'
import { Field, Notice, Primary, Row, Secondary, Slider, Studio } from './kit.jsx'

export function ToneTool({ tool }) {
  const [freq, setFreq] = useState(/dtmf/.test(tool.slug) ? 941 : 440)
  const [type, setType] = useState('sine')
  const [seconds, setSeconds] = useState(2)
  const audio = useRef(null)
  const rec = useRef(null)

  function play() {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    if (/binaural/.test(tool.slug)) {
      const osc2 = ctx.createOscillator()
      const merger = ctx.createChannelMerger(2)
      osc.frequency.value = freq
      osc2.frequency.value = freq + 10
      osc.connect(merger, 0, 0)
      osc2.connect(merger, 0, 1)
      merger.connect(ctx.destination)
      osc.start()
      osc2.start()
      osc.stop(ctx.currentTime + seconds)
      osc2.stop(ctx.currentTime + seconds)
      return
    }
    if (/noise/.test(tool.slug)) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.connect(ctx.destination)
      src.start()
      src.onended = () => ctx.close()
      return
    }
    gain.gain.value = 0.15
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + seconds)
    osc.onended = () => ctx.close()
  }

  function exportWav() {
    const rate = 44100
    const length = rate * seconds
    const samples = new Float32Array(length)
    for (let i = 0; i < length; i++) {
      const t = i / rate
      if (/noise/.test(tool.slug)) samples[i] = Math.random() * 2 - 1
      else if (type === 'square') samples[i] = Math.sin(2 * Math.PI * freq * t) > 0 ? 0.4 : -0.4
      else if (type === 'sawtooth') samples[i] = (2 * ((freq * t) % 1) - 1) * 0.4
      else if (type === 'triangle') samples[i] = (2 * Math.abs(2 * ((freq * t) % 1) - 1) - 1) * 0.4
      else samples[i] = Math.sin(2 * Math.PI * freq * t) * 0.4
    }
    downloadBlob('tone.wav', encodeWav(samples, rate))
  }

  async function record(kind) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' })
    const recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      downloadBlob(kind === 'video' ? 'clip.webm' : 'voice.webm', new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' }))
    }
    rec.current = recorder
    recorder.start()
    setTimeout(() => recorder.state === 'recording' && recorder.stop(), seconds * 1000)
  }

  return (
    <Studio side={
      <>
        <Slider label="Frequency" min={40} max={2000} value={freq} onChange={setFreq} suffix=" Hz" />
        <Field label="Wave"><select value={type} onChange={(e) => setType(e.target.value)}><option>sine</option><option>square</option><option>sawtooth</option><option>triangle</option></select></Field>
        <Slider label="Seconds" min={1} max={10} value={seconds} onChange={setSeconds} />
        <Row>
          <Primary onClick={play}>Play</Primary>
          <Secondary onClick={exportWav}>WAV</Secondary>
        </Row>
        {/voice|record/.test(tool.slug) && <Secondary onClick={() => record('audio')}>Record mic</Secondary>}
        <Notice>Audio is synthesized in this tab with Web Audio.</Notice>
      </>
    }>
      <p className="out" style={{ fontSize: 32 }}>{freq} Hz · {type}</p>
      <audio ref={audio} />
    </Studio>
  )
}

export function AudioEditTool({ tool }) {
  const [file, setFile] = useState(null); const [note, setNote] = useState('Choose an audio file.'); const [gain, setGain] = useState(1); const [speed, setSpeed] = useState(1)
  async function process() {
    if (!file) return setNote('Choose an audio file first.')
    const ctx = new AudioContext(); const buffer = await ctx.decodeAudioData(await file.arrayBuffer()); const input = buffer.getChannelData(0); const reverse = /reverse/.test(tool.slug); const mono = new Float32Array(input.length)
    for (let i = 0; i < input.length; i++) mono[i] = input[reverse ? input.length - i - 1 : i] * gain
    let out = mono
    if (/remove-silence/.test(tool.slug)) out = mono.filter((sample) => Math.abs(sample) > 0.015)
    if (/fade/.test(tool.slug)) for (let i = 0; i < out.length; i++) { const edge = Math.min(1, i / (buffer.sampleRate * .5), (out.length - i) / (buffer.sampleRate * .5)); out[i] *= edge }
    if (/normalize/.test(tool.slug)) { const peak = Math.max(...out.slice(0, Math.min(out.length, 100000)).map(Math.abs), 0.001); out = out.map((sample) => sample / peak) }
    downloadBlob(`anytool-${tool.slug}.wav`, encodeWav(out, Math.round(buffer.sampleRate * speed))); setNote(`${file.name} processed locally · ${out.length} samples`); await ctx.close()
  }
  return <Studio side={<><label className="btn btn-secondary file-btn">Open audio<input type="file" accept="audio/*" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} /></label><Slider label="Gain" min={0.1} max={3} step={0.1} value={gain} onChange={setGain} suffix="×" /><Slider label="Speed / tempo" min={0.5} max={2} step={0.05} value={speed} onChange={setSpeed} suffix="×" /><Primary onClick={process}>Process and download</Primary><Notice>{note}</Notice></>}><p className="out">{tool.name} · browser-local WAV processing</p></Studio>
}

export function VideoTool({ tool }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [note, setNote] = useState('Open a video or start a local recording.')
  const rec = useRef(null)

  function load(file) {
    if (videoRef.current.dataset.objectUrl) URL.revokeObjectURL(videoRef.current.dataset.objectUrl)
    const url = URL.createObjectURL(file)
    videoRef.current.dataset.objectUrl = url
    videoRef.current.src = url
    setNote(file.name)
  }

  function frame() {
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 360
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob((blob) => blob && downloadBlob('frame.png', blob), 'image/png')
  }

  async function capture(display) {
    const stream = await navigator.mediaDevices[display ? 'getDisplayMedia' : 'getUserMedia'](display ? { video: true, audio: true } : { video: true, audio: true })
    videoRef.current.srcObject = stream
    videoRef.current.play()
    const recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      videoRef.current.srcObject = null
      downloadBlob('recording.webm', new Blob(chunks, { type: 'video/webm' }))
    }
    rec.current = recorder
    recorder.start()
    setNote('Recording… press Stop')
  }

  return (
    <Studio side={
      <>
        <label className="btn btn-secondary file-btn">Open video<input type="file" accept="video/*" hidden onChange={(e) => e.target.files[0] && load(e.target.files[0])} /></label>
        <Primary onClick={frame}>Save frame</Primary>
        {/screen/.test(tool.slug) && <Secondary onClick={() => capture(true)}>Record screen</Secondary>}
        {/webcam|camera/.test(tool.slug) && <Secondary onClick={() => capture(false)}>Record camera</Secondary>}
        <Secondary onClick={() => rec.current?.state === 'recording' && rec.current.stop()}>Stop</Secondary>
        <Notice>{note}</Notice>
      </>
    }>
      <div className="canvas-wrap">
        <video ref={videoRef} controls style={{ maxWidth: '100%' }} />
        <canvas ref={canvasRef} hidden />
      </div>
    </Studio>
  )
}

function encodeWav(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)) }
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}
