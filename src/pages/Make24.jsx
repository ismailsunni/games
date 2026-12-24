import { useEffect, useMemo, useRef, useState } from 'react'
import AppHeader from '../components/AppHeader'
import NextDaily from '../components/NextDaily'
import { OPS, daily, firstStep, is24, merge, practice, solution, toTile } from '../utils/make24'

const WEIGHTS = [2, 3, 5] // easy, medium, hard: max 1000
const TOTAL = WEIGHTS.length
const FULL = 30, HALF = 90 // seconds: full points until FULL, dropping to half at HALF
const KEYS = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷' }

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

const points = (r, i) => {
  if (!r.ok) return 0
  const late = Math.min(1, Math.max(0, (r.t - FULL) / (HALF - FULL)))
  return Math.round(WEIGHTS[i] * (100 - 50 * late) * (r.hint ? 0.5 : 1))
}

// Hinted puzzles get the round version of their square.
const emoji = (r) => (!r.ok ? '⬜' : [...(r.t <= FULL ? '🟩🟢' : r.t < HALF ? '🟨🟡' : '🟧🟠')][r.hint ? 1 : 0])

function Value({ v: [n, d] }) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
  const g = gcd(n, d) * Math.sign(d)
  if (d / g === 1) return String(n / g).replace('-', '−')
  return (
    <span className="inline-flex items-center gap-1 text-3xl leading-none">
      {n / g < 0 && '−'}
      <span className="flex flex-col"><span className="border-b-2 border-current px-1 pb-0.5">{Math.abs(n / g)}</span><span className="pt-0.5">{d / g}</span></span>
    </span>
  )
}

function Puzzle({ nums, onDone }) {
  const [history, setHistory] = useState([nums.map(toTile)])
  const [sel, setSel] = useState(null)
  const [op, setOp] = useState(null)
  const [hinted, setHinted] = useState(false)
  const [shake, setShake] = useState(false)
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(start)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])

  const secs = Math.floor((now - start) / 1000)
  const tiles = history.at(-1)
  const stuck = tiles.filter(Boolean).length === 1

  function wrong() {
    setShake(true)
    setTimeout(() => setShake(false), 400)
  }
  // Merges tile i into tile j's place; the result stays selected so steps can be chained.
  function play(past, i, j, o) {
    const cur = past.at(-1)
    const res = merge(cur[i], cur[j], o)
    if (!res.v[1]) return wrong() // ÷ 0
    const next = cur.map((t, k) => (k === i ? null : k === j ? res : t))
    setHistory([...past, next])
    setSel(j)
    setOp(null)
    if (next.filter(Boolean).length > 1) return
    if (is24(res.v)) onDone({ ok: true, t: secs, hint: hinted, expr: res.expr.slice(1, -1) })
    else wrong()
  }
  function tap(i) {
    if (sel === i) { setSel(null); setOp(null) }
    else if (sel != null && op) play(history, sel, i, op)
    else setSel(i)
  }
  function rewind(past) {
    setHistory(past)
    setSel(null)
    setOp(null)
  }
  const undo = () => (history.length > 1 ? rewind(history.slice(0, -1)) : rewind(history))
  const reset = () => rewind(history.slice(0, 1))
  function hint() {
    setHinted(true)
    play(history.slice(0, 1), ...firstStep(nums.map((n) => [n, 1])))
  }

  const keyRef = useRef()
  useEffect(() => {
    keyRef.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Backspace') undo()
      else if (e.key === 'Escape') reset()
      else if (KEYS[e.key] && sel != null && !stuck) { e.preventDefault(); setOp(KEYS[e.key]) }
    }
  })
  useEffect(() => {
    const h = (e) => keyRef.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const btn = 'border border-ink/20 h-11 px-4 rounded-lg font-semibold text-ink disabled:opacity-40'
  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-5">
      <span className="rounded-lg bg-surface px-2.5 py-1 text-sm font-bold tabular-nums text-ink">⏱ {secs}s</span>
      <div className={`grid w-full grid-cols-2 gap-3 ${shake ? 'animate-shake' : ''}`}>
        {tiles.map((t, i) => t ? (
          <button key={`${i}${t.expr}`} onClick={() => tap(i)} aria-pressed={sel === i}
            className={`flex h-32 min-w-0 flex-col items-center justify-center rounded-2xl border-2 px-2 font-display text-5xl font-bold shadow-md animate-flip-in ${sel === i ? 'border-accent bg-accent text-white' : 'border-ink/10 bg-surface text-ink hover:border-accent'}`}>
            <Value v={t.v} />
            {t.expr.length > 2 && <span className="mt-1.5 font-body text-xs font-normal tracking-normal opacity-60">{t.expr.slice(1, -1)}</span>}
          </button>
        ) : <div key={i} className="h-32 rounded-2xl border-2 border-dashed border-ink/10" />)}
      </div>
      <div className="grid w-full grid-cols-4 gap-3">
        {Object.keys(OPS).map((o) => (
          <button key={o} onClick={() => setOp(o)} disabled={sel == null || stuck} aria-pressed={op === o}
            className={`h-14 rounded-xl font-display text-3xl font-bold disabled:opacity-30 ${op === o ? 'bg-accent text-white' : 'bg-ink text-paper'}`}>{o}</button>
        ))}
      </div>
      <p className="h-5 text-sm text-ink/50">
        {stuck ? 'Not 24. Undo or reset.' : sel == null ? 'Pick a number' : !op ? 'Pick an operation' : 'Pick the second number'}
      </p>
      <div className="flex justify-center gap-2">
        <button onClick={undo} disabled={history.length < 2} title="Undo" aria-label="Undo" className={btn}>↩️</button>
        <button onClick={reset} disabled={history.length < 2} title="Reset" aria-label="Reset" className={btn}>🔄</button>
        <button onClick={hint} disabled={hinted} title="Play the first step" className={btn}>💡 Hint</button>
        <button onClick={() => onDone({ ok: false })} title="Skip and see a solution" className={btn}>⏭ Skip</button>
      </div>
    </div>
  )
}

function Game({ puzzles, initial = [], onChange, onRestart, label }) {
  const [results, setResults] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const cur = results.length
  const done = cur >= TOTAL
  const last = results[cur - 1]
  const score = results.reduce((s, r, i) => s + points(r, i), 0)
  const btn = 'bg-accent text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90'

  function finish(r) {
    const next = [...results, r.ok ? r : { ...r, expr: solution(puzzles[cur]) }]
    setResults(next)
    onChange?.(next)
    setPlaying(false)
  }

  async function share() {
    const text = `🎯 Make 24 ${label}\n${score}/1000\n${results.map((r, i) => `${emoji(r)} ${points(r, i)}`).join(' · ')}\n${location.origin}/games/make24`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-1.5">
        {puzzles.map((_, i) => (
          <span key={i} className={`h-4 w-4 ${results[i]?.hint ? 'rounded-full' : 'rounded'} ${results[i] ? (results[i].ok ? 'bg-green-500' : 'bg-ink/25') : i === cur ? 'border-2 border-accent' : 'border border-ink/15'}`} />
        ))}
      </div>
      {playing ? <Puzzle key={cur} nums={puzzles[cur]} onDone={finish} /> : (
        <>
          {last && !done && (
            <div className="text-center animate-slide-up">
              <p className={`font-semibold ${last.ok ? 'text-green-600' : 'text-ink/60'}`}>{last.ok ? `✓ Solved in ${last.t}s · +${points(last, cur - 1)}` : '⏭ Skipped. One solution:'}</p>
              <p className="mt-1 font-display text-2xl font-bold text-ink">{last.expr} = 24</p>
            </div>
          )}
          {done ? (
            <>
              <p className="font-display text-3xl font-bold text-ink">{score}<span className="text-xl text-ink/40">/1000</span></p>
              {!onRestart && <NextDaily lang="en" />}
              <div className="flex gap-2">
                <button onClick={share} className={btn}>{copied ? '✅ Copied!' : '📤 Share'}</button>
                {onRestart && <button onClick={onRestart} className="rounded-lg border border-ink/20 px-5 py-2.5 font-semibold text-ink hover:border-accent">Play again</button>}
              </div>
              <ul className="space-y-1 text-sm text-ink/70">
                {results.map((r, i) => <li key={i}>{emoji(r)} <b className="text-ink">{r.expr}</b>{r.ok && ` · ${r.t}s`} · {points(r, i)}</li>)}
              </ul>
            </>
          ) : <button onClick={() => setPlaying(true)} className={btn} autoFocus>{cur ? `Next (${cur + 1}/${TOTAL}) →` : 'Start'}</button>}
        </>
      )}
    </div>
  )
}

function Daily() {
  const [date] = useState(today)
  const key = `make24-v2-${date}`
  const puzzles = useMemo(() => daily(date), [date])
  return <Game puzzles={puzzles} initial={load(key) || []} onChange={(r) => save(key, r)} label={date} />
}

function Practice() {
  const [puzzles, setPuzzles] = useState(practice)
  return <Game key={puzzles.join()} puzzles={puzzles} onRestart={() => setPuzzles(practice())} label="(practice)" />
}

const help = (
  <>
    <p>Make 24 from four numbers using + − × ÷. Use every number exactly once. {TOTAL} puzzles: easy, medium and hard. No time limit.</p>
    <ol>
      <li>Tap a number, an operation, then a second number.</li>
      <li>The two merge into their result, ready for the next step.</li>
      <li>Merge until one tile is left. It has to be 24.</li>
    </ol>
    <p>Order matters for − and ÷: the first number tapped goes first. Fractions and negatives are fine along the way.</p>
    <ul>
      <li>↩️ undo · 🔄 start over</li>
      <li>💡 starts over and plays the first step for you</li>
      <li>⏭ skip and see a solution</li>
      <li>Keyboard: + - * /, Backspace to undo, Esc to reset</li>
    </ul>
    <p>Score: up to 200 for easy, 300 for medium and 500 for hard. Full points within {FULL}s, dropping to half at {HALF}s and staying there. 💡 halves the points, ⏭ scores 0.</p>
    <p>🟩 full speed · 🟨 under {HALF}s · 🟧 slower · ⬜ skipped. Round (🟢) = used 💡.</p>
  </>
)

export default function Make24() {
  const [mode, setMode] = useState('daily')
  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} title="🎯 Make 24" />
      <main className="mx-auto max-w-2xl px-4 pb-8 pt-4">
        <div className="mb-6 flex justify-end">
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-ink/10 text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        {mode === 'daily' ? <Daily /> : <Practice />}
      </main>
    </div>
  )
}
