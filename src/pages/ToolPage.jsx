import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { categoryById, getTool, toolsIn } from '../data/index.js'
import { isFavorite, pushRecent, toggleFavorite } from '../lib/storage.js'
import { kindOf } from '../tools/resolve.js'
import { monogram } from './Pages.jsx'
import { CloudJobPanel, isHeavyTool } from '../components/CloudJobPanel.jsx'

const loaders = {
  json: () => import('../tools/dataTools.jsx').then((m) => m.JsonTool),
  csv: () => import('../tools/dataTools.jsx').then((m) => m.CsvTool),
  sql: () => import('../tools/dataTools.jsx').then((m) => m.SqlTool),
  xml: () => import('../tools/dataTools.jsx').then((m) => m.XmlTool),
  jwt: () => import('../tools/devTools.jsx').then((m) => m.JwtTool),
  encode: () => import('../tools/devTools.jsx').then((m) => m.EncodeTool),
  regex: () => import('../tools/devTools.jsx').then((m) => m.RegexTool),
  uuid: () => import('../tools/devTools.jsx').then((m) => m.UuidTool),
  hash: () => import('../tools/devTools.jsx').then((m) => m.HashTool),
  password: () => import('../tools/devTools.jsx').then((m) => m.PasswordTool),
  totp: () => import('../tools/devTools.jsx').then((m) => m.TotpTool),
  aes: () => import('../tools/devTools.jsx').then((m) => m.AesTool),
  http: () => import('../tools/devTools.jsx').then((m) => m.HttpTool),
  diff: () => import('../tools/devTools.jsx').then((m) => m.DiffTool),
  devextra: () => import('../tools/devTools.jsx').then((m) => m.ExtraTool),
  text: () => import('../tools/textTools.jsx').then((m) => m.TextTool),
  design: () => import('../tools/designTools.jsx').then((m) => m.DesignTool),
  image: () => import('../tools/imageTools.jsx').then((m) => m.ImageTool),
  calc: () => import('../tools/calcTools.jsx').then((m) => m.CalcTool),
  time: () => import('../tools/timeTools.jsx').then((m) => m.TimeTool),
  tone: () => import('../tools/mediaTools.jsx').then((m) => m.ToneTool),
  audioedit: () => import('../tools/mediaTools.jsx').then((m) => m.AudioEditTool),
  video: () => import('../tools/mediaTools.jsx').then((m) => m.VideoTool),
  zip: () => import('../tools/fileTools.jsx').then((m) => m.ZipTool),
  pdf: () => import('../tools/fileTools.jsx').then((m) => m.PdfTool),
  qr: () => import('../tools/fileTools.jsx').then((m) => m.QrTool),
  invoice: () => import('../tools/fileTools.jsx').then((m) => m.InvoiceTool),
  inspector: () => import('../tools/fileTools.jsx').then((m) => m.InspectorTool),
}

export function ToolPage() {
  const { slug } = useParams()
  const tool = getTool(slug)
  const [fav, setFav] = useState(() => (tool ? isFavorite(tool.slug) : false))
  const [Engine, setEngine] = useState(null)
  const kind = tool ? kindOf(tool.slug) : 'inspector'

  useEffect(() => {
    if (!tool) return
    pushRecent(tool.slug)
    setFav(isFavorite(tool.slug))
    let live = true
    setEngine(null)
    ;(loaders[kind] || loaders.inspector)().then((Comp) => {
      if (live) setEngine(() => Comp)
    })
    return () => {
      live = false
    }
  }, [tool, kind])

  if (!tool) {
    return (
      <article className="prose">
        <h1>Tool not found</h1>
        <p>That slug is not in the catalog.</p>
        <Link to="/tools">Browse all tools</Link>
      </article>
    )
  }

  const cat = categoryById[tool.cat]
  const related = toolsIn(tool.cat).filter((item) => item.slug !== tool.slug).slice(0, 3)

  return (
    <article>
      <header className="tool-head">
        <div className="mono-badge" style={{ background: cat?.color || '#f6dc84' }}>{monogram(tool.name)}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Link to={`/${tool.cat}`} className="muted" style={{ fontWeight: 700 }}>{cat?.name} · Free browser tool</Link>
          <h1>{tool.name}</h1>
          <div className="tool-meta">
            <span className="pill-soft"><i className="mint-dot" /> 100% free · no upload</span>
          </div>
        </div>
        <button
          className="star"
          type="button"
          onClick={() => setFav(toggleFavorite(tool.slug))}
        >
          {fav ? '★ Saved' : '☆ Save'}
        </button>
      </header>
      {isHeavyTool(tool.slug) && <CloudJobPanel tool={tool} />}
      {Engine ? <Engine tool={tool} /> : <p className="muted">Opening local tool…</p>}
      <article className="prose">
        <p><strong>Quick facts.</strong> {tool.blurb} It runs in this tab. Refreshing the page clears the file from memory.</p>
        <h2>Related free tools</h2>
        <div className="tool-grid">
          {related.map((item) => (
            <Link key={item.slug} to={`/tools/${item.slug}`} className="tool-card">
              <span className="cat-tag">{categoryById[item.cat]?.name}</span>
              <h3>{item.name}</h3>
              <p>{item.blurb}</p>
              <span className="open">Open →</span>
            </Link>
          ))}
        </div>
      </article>
    </article>
  )
}
