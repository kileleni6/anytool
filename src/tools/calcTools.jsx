import { useMemo, useState } from 'react'
import { Field, Row, Stat, Studio } from './kit.jsx'

export function CalcTool({ tool }) {
  const kind = pick(tool.slug)
  return (
    <Studio>
      {kind === 'bmi' && <Bmi />}
      {kind === 'loan' && <Loan />}
      {kind === 'interest' && <Interest />}
      {kind === 'margin' && <Margin slug={tool.slug} />}
      {kind === 'unit' && <Units slug={tool.slug} />}
      {kind === 'age' && <p>Use the date tools for age. This calculator is the percentage tool.</p>}
      {kind === 'percent' && <Percent />}
      {kind === 'conversion' && <ConversionRate />}
      {kind === 'math' && <MathBits slug={tool.slug} />}
      {kind === 'bill' && <Bill />}
    </Studio>
  )
}

function pick(slug) {
  if (/conversion-rate/.test(slug)) return 'conversion'
  if (/bmi|calorie/.test(slug)) return 'bmi'
  if (/loan|mortgage/.test(slug)) return 'loan'
  if (/interest|savings|rule-of-72|roi|roas/.test(slug)) return 'interest'
  if (/margin|markup|break-even|discount/.test(slug)) return 'margin'
  if (/convert|byte|length|weight|temp|unit|currency/.test(slug)) return 'unit'
  if (/roman|prime|gcd|quadratic|dice/.test(slug)) return 'math'
  if (/split-bill|tip/.test(slug)) return 'bill'
  return 'percent'
}

function Num({ label, value, set, step = 'any' }) {
  return <Field label={label}><input type="number" step={step} value={value} onChange={(e) => set(e.target.value)} /></Field>
}

function Bmi() {
  const [kg, setKg] = useState('72')
  const [cm, setCm] = useState('176')
  const bmi = Number(kg) / (Number(cm) / 100) ** 2
  const label = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese'
  return <div className="stats"><Stat label="BMI" value={Number.isFinite(bmi) ? bmi.toFixed(1) : '—'} /><Stat label="Category" value={Number.isFinite(bmi) ? label : '—'} /><Num label="Weight kg" value={kg} set={setKg} /><Num label="Height cm" value={cm} set={setCm} /></div>
}

function Loan() {
  const [amount, setAmount] = useState('250000')
  const [rate, setRate] = useState('6.5')
  const [years, setYears] = useState('30')
  const r = Number(rate) / 100 / 12
  const n = Number(years) * 12
  const pay = r === 0 ? Number(amount) / n : (Number(amount) * r) / (1 - (1 + r) ** -n)
  return (
    <div>
      <Row><Num label="Principal" value={amount} set={setAmount} /><Num label="APR %" value={rate} set={setRate} /><Num label="Years" value={years} set={setYears} /></Row>
      <div className="stats" style={{ marginTop: 12 }}><Stat label="Monthly" value={money(pay)} /><Stat label="Total interest" value={money(pay * n - Number(amount))} /></div>
    </div>
  )
}

function Interest() {
  const [principal, setPrincipal] = useState('10000')
  const [rate, setRate] = useState('7')
  const [years, setYears] = useState('10')
  const future = Number(principal) * (1 + Number(rate) / 100) ** Number(years)
  const double = 72 / (Number(rate) || 1)
  return (
    <div>
      <Row><Num label="Principal" value={principal} set={setPrincipal} /><Num label="Annual %" value={rate} set={setRate} /><Num label="Years" value={years} set={setYears} /></Row>
      <div className="stats" style={{ marginTop: 12 }}><Stat label="Future value" value={money(future)} /><Stat label="Rule of 72" value={`${double.toFixed(1)} yrs`} /></div>
    </div>
  )
}

function Margin({ slug }) {
  const [cost, setCost] = useState('40')
  const [price, setPrice] = useState('100')
  const [fixed, setFixed] = useState('2000')
  const margin = ((Number(price) - Number(cost)) / Number(price)) * 100
  const markup = ((Number(price) - Number(cost)) / Number(cost)) * 100
  const units = Number(fixed) / (Number(price) - Number(cost))
  return (
    <div>
      <Row><Num label="Cost" value={cost} set={setCost} /><Num label="Price" value={price} set={setPrice} />{/break/.test(slug) && <Num label="Fixed costs" value={fixed} set={setFixed} />}</Row>
      <div className="stats" style={{ marginTop: 12 }}>
        <Stat label="Margin" value={`${margin.toFixed(1)}%`} />
        <Stat label="Markup" value={`${markup.toFixed(1)}%`} />
        {/break/.test(slug) && <Stat label="Break-even units" value={Number.isFinite(units) ? units.toFixed(1) : '—'} />}
      </div>
    </div>
  )
}

function ConversionRate() {
  const [visitors, setVisitors] = useState('1000')
  const [conversions, setConversions] = useState('75')
  const [spend, setSpend] = useState('500')
  const rate = Number(visitors) ? Number(conversions) / Number(visitors) * 100 : 0
  const cpa = Number(conversions) ? Number(spend) / Number(conversions) : 0
  return <div><Row><Num label="Visitors / clicks" value={visitors} set={setVisitors} /><Num label="Conversions" value={conversions} set={setConversions} /><Num label="Spend" value={spend} set={setSpend} /></Row><div className="stats" style={{ marginTop: 12 }}><Stat label="Conversion rate" value={`${rate.toFixed(2)}%`} /><Stat label="CPA" value={money(cpa)} /></div></div>
}

function Percent() {
  const [a, setA] = useState('15')
  const [b, setB] = useState('80')
  return (
    <div>
      <Row><Num label="Percent" value={a} set={setA} /><Num label="Of" value={b} set={setB} /></Row>
      <div className="stats" style={{ marginTop: 12 }}>
        <Stat label="Result" value={(Number(a) / 100 * Number(b)).toFixed(2)} />
        <Stat label="A is % of B" value={((Number(a) / Number(b)) * 100).toFixed(2) + '%'} />
      </div>
    </div>
  )
}

function Units({ slug }) {
  const table = /temp/.test(slug) ? null : /byte/.test(slug) ? bytes : /weight/.test(slug) ? weight : length
  const [value, setValue] = useState('1')
  const [from, setFrom] = useState(table ? Object.keys(table)[0] : 'C')
  const [c, setC] = useState('21')
  if (!table) {
    const n = Number(c)
    return <div><Num label="Celsius" value={c} set={setC} /><div className="stats"><Stat label="Fahrenheit" value={((n * 9) / 5 + 32).toFixed(2)} /><Stat label="Kelvin" value={(n + 273.15).toFixed(2)} /></div></div>
  }
  const base = Number(value) * table[from]
  return (
    <div>
      <Row>
        <Num label="Value" value={value} set={setValue} />
        <Field label="From"><select value={from} onChange={(e) => setFrom(e.target.value)}>{Object.keys(table).map((key) => <option key={key}>{key}</option>)}</select></Field>
      </Row>
      <div className="stats" style={{ marginTop: 12 }}>{Object.entries(table).map(([key, factor]) => <Stat key={key} label={key} value={(base / factor).toFixed(4).replace(/\.?0+$/, '')} />)}</div>
    </div>
  )
}

const length = { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 }
const weight = { kg: 1, g: 0.001, lb: 0.453592, oz: 0.0283495 }
const bytes = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }

function MathBits({ slug }) {
  const [n, setN] = useState('12')
  const [m, setM] = useState('18')
  const value = useMemo(() => {
    const a = Number(n), b = Number(m)
    if (/roman/.test(slug)) return toRoman(a)
    if (/prime/.test(slug)) return isPrime(a) ? 'prime' : 'not prime'
    if (/gcd|lcm/.test(slug)) return `gcd ${gcd(a, b)} · lcm ${(a / gcd(a, b)) * b}`
    if (/quadratic/.test(slug)) return quad(a, b, 1)
    if (/dice/.test(slug)) return String(1 + Math.floor(Math.random() * (a || 6)))
    return String(a)
  }, [slug, n, m])
  return <div><Row><Num label="A" value={n} set={setN} /><Num label="B" value={m} set={setM} /></Row><p className="out">{value}</p></div>
}

function Bill() {
  const [total, setTotal] = useState('86')
  const [tip, setTip] = useState('18')
  const [people, setPeople] = useState('3')
  const withTip = Number(total) * (1 + Number(tip) / 100)
  return <div><Row><Num label="Bill" value={total} set={setTotal} /><Num label="Tip %" value={tip} set={setTip} /><Num label="People" value={people} set={setPeople} /></Row><div className="stats" style={{ marginTop: 12 }}><Stat label="Total" value={money(withTip)} /><Stat label="Each" value={money(withTip / Number(people))} /></div></div>
}

function money(n) {
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD' })
}
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a }
function isPrime(n) {
  if (n < 2 || !Number.isInteger(n)) return false
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false
  return true
}
function toRoman(num) {
  if (!Number.isInteger(num) || num < 1 || num > 3999) return '1–3999'
  const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let out = ''
  for (const [v, s] of map) while (num >= v) { out += s; num -= v }
  return out
}
function quad(a, b, c) {
  const d = b * b - 4 * a * c
  if (d < 0) return 'no real roots'
  const s = Math.sqrt(d)
  return `${((-b + s) / (2 * a)).toFixed(3)}, ${((-b - s) / (2 * a)).toFixed(3)}`
}
