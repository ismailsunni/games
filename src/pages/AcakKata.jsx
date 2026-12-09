import { useEffect, useMemo, useRef, useState } from 'react'
import Countdown from '../components/Countdown'
import AppHeader from '../components/AppHeader'

const LEVELS = [['Mudah', 5, 6], ['Sedang', 7, 8], ['Sulit', 9, 10]]
const PER_LEVEL = 6
const TOTAL = LEVELS.length * PER_LEVEL
const TIME = 30

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

function rng(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

function shuffle(letters, rand, avoid) {
  for (let n = 0; n < 50; n++) {
    const a = [...letters]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]]
    }
    if (!avoid(a.join(''))) return a
  }
  return [...letters]
}

// 6 words per level, each a random length within the level's range, shortest first.
// Each of Sulit's last 2 words is an 11+ letter word (pooled under XL) half the time.
const XL = 11
function pick(data, seed) {
  const rand = rng(seed)
  const out = new Set()
  for (const [, min, max] of LEVELS) {
    const lens = Array.from({ length: PER_LEVEL }, () => min + Math.floor(rand() * (max - min + 1))).sort((a, b) => a - b)
    if (max === LEVELS.at(-1)[2]) for (const k of [PER_LEVEL - 2, PER_LEVEL - 1]) if (rand() < 0.5) lens[k] = XL
    for (const n of lens) {
      const pool = data.byLen[n]
      let w
      do w = pool[Math.floor(rand() * pool.length)]
      while (out.has(w))
      out.add(w)
    }
  }
  return [...out].map((word) => ({ word, tiles: shuffle(word, rand, (s) => data.valid.has(s)) }))
}

const emoji = (r) => (!r.ok ? '🟥' : r.t < 10 ? '🟩' : r.t < 20 ? '🟨' : '🟧')

function Word({ word, tiles: initialTiles, valid, onDone }) {
  const [tiles, setTiles] = useState(initialTiles)
  const [picked, setPicked] = useState([])
  const [shuffled, setShuffled] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [start] = useState(() => Date.now())

  function add(i) {
    if (wrong || picked.includes(i)) return
    const next = [...picked, i]
    setPicked(next)
    if (next.length < word.length) return
    const guess = next.map((j) => tiles[j]).join('')
    if (guess === word || valid.has(guess)) return onDone({ ok: true, t: Math.round((Date.now() - start) / 1000), guess })
    setWrong(true)
    setTimeout(() => setWrong(false), 400)
  }
  const back = () => !wrong && setPicked(picked.slice(0, -1))
  const clear = () => !wrong && setPicked([])
  function reshuffle() {
    if (shuffled) return
    setShuffled(true)
    setPicked([])
    setTiles(shuffle(tiles, Math.random, (s) => s === tiles.join('')))
  }

  const keyRef = useRef()
  useEffect(() => {
    keyRef.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Backspace') back()
      else if (e.key === 'Escape') clear()
      else if (e.key === ' ' || e.key === 'Shift') { e.preventDefault(); reshuffle() }
      else if (/^[a-z]$/i.test(e.key)) {
        const i = tiles.findIndex((l, j) => l === e.key.toLowerCase() && !picked.includes(j))
        if (i >= 0) add(i)
      }
    }
  })
  useEffect(() => {
    const h = (e) => keyRef.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const tile = `rounded-lg flex items-center justify-center font-display font-bold uppercase ${word.length > 10 ? 'text-lg' : word.length > 8 ? 'text-xl' : 'text-2xl'}`
  const size = { width: `min(3.5rem, calc((100vw - 2rem) / ${word.length} - 0.375rem))`, aspectRatio: '1' }
  return (
    <div className="flex flex-col items-center gap-5">
      <Countdown secs={TIME} onEnd={() => onDone({ ok: false })} />
      <div className={`flex gap-1.5 ${wrong ? 'animate-shake' : ''}`}>
        {tiles.map((_, k) => {
          const j = picked[k]
          return (
            <button key={k} onClick={back} style={size} className={`${tile} border-2 ${j != null ? (wrong ? 'border-red-500 text-red-500' : 'border-accent text-ink') : 'border-ink/15'}`}>
              {j != null && tiles[j]}
            </button>
          )
        })}
      </div>
      <div className="flex gap-1.5">
        {tiles.map((l, i) => (
          <button key={i} onClick={() => add(i)} style={size} disabled={picked.includes(i)} className={`${tile} bg-ink text-paper shadow-md active:scale-95 transition disabled:opacity-15`}>{l}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={back} disabled={!picked.length} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink disabled:opacity-40">⌫ Hapus</button>
        <button onClick={clear} disabled={!picked.length} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink disabled:opacity-40">✕ Kosongkan</button>
        <button onClick={reshuffle} disabled={shuffled} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink disabled:opacity-40">🔀 Acak {shuffled ? '(0)' : '(1)'}</button>
      </div>
      <p className="hidden sm:block text-xs text-ink/40">Ketik hurufnya · Backspace hapus · Esc kosongkan · Spasi/Shift acak</p>
    </div>
  )
}

function Game({ data, words, initial = [], onChange, onRestart, label }) {
  const [results, setResults] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const cur = results.length
  const done = cur >= TOTAL
  const last = results[cur - 1]
  const found = results.filter((r) => r.ok).length
  const btn = 'bg-accent text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90'

  function finish(r) {
    const next = [...results, r]
    setResults(next)
    onChange?.(next)
    if (!r.ok) setPlaying(false) // pause to show the answer
  }

  async function share() {
    const rows = LEVELS.map((_, l) => results.slice(l * PER_LEVEL, (l + 1) * PER_LEVEL).map(emoji).join('')).join('\n')
    const text = `🔤 AcakKata ${label}\n${found}/${TOTAL}\n${rows}\n${location.origin}/games/acakkata`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-wrap justify-center gap-3">
        {LEVELS.map(([name], l) => (
          <div key={name} className="flex flex-col items-center gap-1">
            <span className={`text-xs ${Math.floor(cur / PER_LEVEL) === l && !done ? 'text-accent font-semibold' : 'text-ink/50'}`}>{name}</span>
            <div className="flex gap-1">
              {words.slice(l * PER_LEVEL, (l + 1) * PER_LEVEL).map((_, k) => {
                const i = l * PER_LEVEL + k
                return <span key={i} className={`w-3.5 h-3.5 sm:w-5 sm:h-5 rounded ${results[i] ? (results[i].ok ? 'bg-green-500' : 'bg-red-500') : i === cur ? 'border-2 border-accent' : 'border border-ink/15'}`} />
              })}
            </div>
          </div>
        ))}
      </div>

      {done ? (
        <>
          <p className="font-display text-3xl font-bold text-ink">{found}<span className="text-ink/40 text-xl">/{TOTAL}</span></p>
          <div className="flex gap-2">
            <button onClick={share} className={btn}>{copied ? '✅ Copied!' : '📤 Share'}</button>
            {onRestart && <button onClick={onRestart} className="border border-ink/20 px-5 py-2.5 rounded-lg font-semibold text-ink hover:border-accent">Main lagi</button>}
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-sm text-ink/70">
            {words.map((w, i) => <li key={i}>{emoji(results[i])} <b className="text-ink uppercase">{w.word}</b>{results[i].ok && ` · ${results[i].t}s`}</li>)}
          </ul>
        </>
      ) : playing ? (
        <>
          <Word key={cur} {...words[cur]} valid={data.valid} onDone={finish} />
          {last?.ok && <p key={`ok${cur}`} className="text-sm text-green-600 animate-slide-up">✓ <b className="uppercase">{last.guess}</b>{last.guess !== words[cur - 1].word && <span className="uppercase"> ({words[cur - 1].word})</span>} · {last.t}s</p>}
        </>
      ) : (
        <>
          {last && !last.ok && <p className="text-ink">⏰ Waktu habis! Jawabannya <b className="uppercase">{words[cur - 1].word}</b></p>}
          <button onClick={() => setPlaying(true)} className={btn} autoFocus>
            {cur === 0 ? 'Mulai' : last && !last.ok ? 'Lanjut →' : `Lanjutkan (${cur + 1}/${TOTAL})`}
          </button>
        </>
      )}
    </div>
  )
}

function Daily({ data }) {
  const date = today()
  const key = `acakkata-v5-${date}`
  const words = useMemo(() => pick(data, `acak-${date}`), [data, date])
  return <Game data={data} words={words} initial={load(key) || []} onChange={(r) => save(key, r)} label={date} />
}

function Practice({ data }) {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const words = useMemo(() => pick(data, seed), [data, seed])
  return <Game key={seed} data={data} words={words} onRestart={() => setSeed(String(Math.random()))} label="(practice)" />
}

export default function AcakKata() {
  const [mode, setMode] = useState('daily')
  const [data, setData] = useState(null)
  useEffect(() => {
    Promise.all([import('../data/kata5.json'), import('../data/semantika.json'), import('../data/acakkata.json')]).then(([{ default: k }, { default: s }, { default: a }]) => {
      const five = k.answers.split(' ')
      const affixed = new Set(a.affixed.split(' '))
      const sem = s.answers.split(' ').filter((w) => /^[a-z]+$/.test(w) && !affixed.has(w))
      const byLen = {}
      for (const w of [...five, ...sem.filter((w) => w.length > 5 && w.length < 8), ...a.long.split(' ')]) (byLen[Math.min(w.length, XL)] ??= new Set()).add(w)
      for (const n in byLen) byLen[n] = [...byLen[n]]
      setData({ byLen, valid: new Set([...k.valid.split(' '), ...a.alt.split(' '), ...Object.values(byLen).flat()]) })
    })
  }, [])

  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader title="🔤 AcakKata" />
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        <div className="flex items-start justify-between gap-3 mb-6">
          <p className="text-sm text-ink/60">Susun {TOTAL} kata dasar dari huruf acak. Pakai semua huruf, {TIME} detik dan 1× acak per kata.</p>
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        {!data ? <p className="text-center text-ink/50">Memuat kata…</p>
          : mode === 'daily' ? <Daily key="daily" data={data} /> : <Practice key="practice" data={data} />}
      </main>
    </div>
  )
}
