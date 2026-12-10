import { useEffect, useMemo, useRef, useState } from 'react'
import Countdown from '../components/Countdown'
import AppHeader from '../components/AppHeader'
import NextDaily from '../components/NextDaily'
import StatsButton from '../components/Stats'
import { useRecord } from '../utils/stats'

// One word per length: 4…10 letters, then one 11+ letter word (pooled under XL).
const XL = 11
const LENS = [4, 5, 6, 7, 8, 9, 10, XL]
const TOTAL = LENS.length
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

function pick(data, seed) {
  const rand = rng(seed)
  return LENS.map((n) => data.byLen[n][Math.floor(rand() * data.byLen[n].length)]).map((word) => ({ word, tiles: shuffle(word, rand, (s) => data.valid.has(s)) }))
}

// Hinted words get the round version of their square.
const emoji = (r) => [...(r.pass ? '⬜⚪' : !r.ok ? '🟥🔴' : r.t < 10 ? '🟩🟢' : r.t < 20 ? '🟨🟡' : '🟧🟠')][r.hint ? 1 : 0]

function Word({ word, tiles: initialTiles, valid, onDone }) {
  const [tiles, setTiles] = useState(initialTiles)
  const [picked, setPicked] = useState([])
  const [shuffled, setShuffled] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [start] = useState(() => Date.now())
  const [secs, setSecs] = useState(TIME) // halved by the hint; Countdown restarts when it changes
  const lock = secs < TIME ? 1 : 0 // the hinted first letter can't be removed
  const done = (r) => onDone(lock ? { ...r, hint: true } : r)

  function add(i) {
    if (wrong || picked.includes(i)) return
    const next = [...picked, i]
    setPicked(next)
    if (next.length < word.length) return
    const guess = next.map((j) => tiles[j]).join('')
    if (guess === word || valid.has(guess)) return done({ ok: true, t: Math.round((Date.now() - start) / 1000), guess })
    setWrong(true)
    setTimeout(() => setWrong(false), 400)
  }
  const back = () => !wrong && picked.length > lock && setPicked(picked.slice(0, -1))
  const clear = () => !wrong && setPicked(picked.slice(0, lock))
  function reshuffle() {
    if (shuffled) return
    const next = shuffle(tiles, Math.random, (s) => s === tiles.join(''))
    setShuffled(true)
    setTiles(next)
    setPicked(lock ? [next.indexOf(word[0])] : [])
  }
  function hint() {
    if (lock || wrong) return
    setSecs(Math.max(1, Math.ceil((TIME * 1000 - (Date.now() - start)) / 2000)))
    setPicked([tiles.indexOf(word[0])])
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

  const btn = 'border border-ink/20 min-w-12 h-11 px-3 rounded-lg font-semibold text-lg text-ink disabled:opacity-40'
  const face = 'flex items-center justify-center font-display font-bold uppercase'
  const tile = `${face} rounded-lg w-12 h-12 sm:w-14 sm:h-14 text-2xl`
  // The answer stays on one line so the word reads as a whole; it shrinks to fit long words.
  const slot = `${face} aspect-square leading-none rounded-md sm:rounded-lg w-[min(3rem,calc((100vw-2rem)/var(--n)-0.25rem))] sm:w-14 ${word.length > 8 ? 'text-xl' : 'text-2xl'} sm:text-2xl`
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-2">
        <Countdown secs={secs} onEnd={() => done({ ok: false })} />
        {lock > 0 && <span className="text-sm text-accent font-semibold animate-slide-up">💡 Waktu dipotong setengah</span>}
      </div>
      <div style={{ '--n': word.length }} className={`flex justify-center gap-1 sm:gap-1.5 ${wrong ? 'animate-shake' : ''}`}>
        {tiles.map((_, k) => {
          const j = picked[k]
          return (
            <button key={k} onClick={back} className={`${slot} border-2 ${k < lock ? 'border-accent bg-accent text-white' : j != null ? (wrong ? 'border-red-500 text-red-500' : 'border-accent text-ink') : 'border-ink/15'}`}>
              {j != null && tiles[j]}
            </button>
          )
        })}
      </div>
      {/* Letters and actions sit at the bottom on phones, within thumb reach. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 border-t border-ink/10 bg-paper/95 backdrop-blur px-2 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:gap-5 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      <div className="flex flex-wrap justify-center gap-1.5">
        {tiles.map((l, i) => (
          <button key={i} onClick={() => add(i)} disabled={picked.includes(i)} className={`${tile} bg-ink text-paper shadow-md active:scale-95 transition disabled:opacity-15`}>{l}</button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={back} disabled={picked.length <= lock} title="Hapus" className={btn}>⌫</button>
        <button onClick={clear} disabled={picked.length <= lock} title="Kosongkan" className={btn}>🧹</button>
        <button onClick={reshuffle} disabled={shuffled} title="Acak ulang (1×)" className={btn}>🔀</button>
        <button onClick={hint} disabled={lock > 0} title="Huruf pertama, waktu −½" className={btn}>💡 −⏱/2</button>
        <button onClick={() => done({ ok: false, pass: true })} title="Lewati" className={btn}>⏭</button>
      </div>
      </div>
      <p className="hidden sm:block text-xs text-ink/40">Ketik hurufnya · Backspace hapus · Esc kosongkan · Spasi/Shift acak</p>
    </div>
  )
}

function Game({ data, words, initial = [], onChange, date = null, onRestart, label }) {
  const [results, setResults] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const cur = results.length
  const done = cur >= TOTAL
  const last = results[cur - 1]
  const found = results.filter((r) => r.ok).length
  useRecord('acakkata', date, done, found)
  const btn = 'bg-accent text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90'

  function finish(r) {
    const next = [...results, r]
    setResults(next)
    onChange?.(next)
    if (!r.ok) setPlaying(false) // pause to show the answer
  }

  async function share() {
    const text = `🔤 AcakKata ${label}\n${found}/${TOTAL}\n${results.map(emoji).join('')}\n${location.origin}/games/acakkata`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-1">
        {words.map((_, i) => (
          <span key={i} className={`w-3.5 h-3.5 sm:w-5 sm:h-5 ${results[i]?.hint ? 'rounded-full' : 'rounded'} ${results[i] ? (results[i].pass ? 'bg-ink/25' : results[i].ok ? 'bg-green-500' : 'bg-red-500') : i === cur ? 'border-2 border-accent' : 'border border-ink/15'}`} />
        ))}
      </div>

      {done ? (
        <>
          <p className="font-display text-3xl font-bold text-ink">{found}<span className="text-ink/40 text-xl">/{TOTAL}</span></p>
          {!onRestart && <NextDaily />}
          <div className="flex gap-2">
            <button onClick={share} className={btn}>{copied ? '✅ Tersalin!' : '📤 Bagikan'}</button>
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
          {last && !last.ok && <p className="text-ink">{last.pass ? '⏭ Dilewati.' : '⏰ Waktu habis!'} Jawabannya <b className="uppercase">{words[cur - 1].word}</b></p>}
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
  const key = `acakkata-v7-${date}`
  const words = useMemo(() => pick(data, `acak-${date}`), [data, date])
  return <Game data={data} words={words} initial={load(key) || []} onChange={(r) => save(key, r)} date={date} label={date} />
}

function Practice({ data }) {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const words = useMemo(() => pick(data, seed), [data, seed])
  return <Game key={seed} data={data} words={words} onRestart={() => setSeed(String(Math.random()))} label="(latihan)" />
}

const MODES = { daily: 'Harian', practice: 'Latihan', learn: 'Belajar' }

const help = (
  <>
    <p>Susun {TOTAL} kata dasar dari huruf acak, dari 4 huruf sampai 11+. Pakai semua huruf, {TIME} detik per kata. Kata lain yang sah dari huruf yang sama juga benar.</p>
    <ul>
      <li>⌫ hapus satu · 🧹 kosongkan · 🔀 acak ulang (1×)</li>
      <li>💡 huruf pertama, tapi sisa waktu dipotong setengah</li>
      <li>⏭ lewati kata</li>
      <li>Di komputer: ketik hurufnya, Backspace, Esc, Spasi untuk acak</li>
    </ul>
    <p>Skor: 🟩 &lt;10s · 🟨 &lt;20s · 🟧 lebih lama · 🟥 waktu habis · ⬜ dilewati. Bulat (🟢) = pakai 💡.</p>
    <p className="text-ink/50">Terinspirasi dari <a href="https://pzlgames.com/games/18words/" target="_blank" rel="noreferrer" className="underline hover:text-accent">18 Words</a>.</p>
  </>
)

export default function AcakKata() {
  const [mode, setMode] = useState('daily')
  const [data, setData] = useState(null)
  useEffect(() => {
    Promise.all([import('../data/kata5.json'), import('../data/semantika.json'), import('../data/acakkata.json')]).then(([{ default: k }, { default: s }, { default: a }]) => {
      const five = k.answers.split(' ')
      const affixed = new Set(a.affixed.split(' '))
      const sem = s.answers.split(' ').filter((w) => /^[a-z]+$/.test(w) && !affixed.has(w))
      const byLen = {}
      for (const w of [...five, ...sem.filter((w) => w.length === 4 || (w.length > 5 && w.length < 8)), ...a.long.split(' ')]) (byLen[Math.min(w.length, XL)] ??= new Set()).add(w)
      for (const n in byLen) byLen[n] = [...byLen[n]]
      setData({ byLen, valid: new Set([...k.valid.split(' '), ...a.alt.split(' '), ...Object.values(byLen).flat()]) })
    })
  }, [])

  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} lang="id" title="🔤 AcakKata"><StatsButton id="acakkata" max={TOTAL} note={`Skor = kata yang ditemukan, dari ${TOTAL}.`} /></AppHeader>
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        <div className="flex justify-end mb-6">
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{MODES[m]}</button>
            ))}
          </div>
        </div>
        {!data ? <p className="text-center text-ink/50">Memuat kata…</p>
          : mode === 'daily' ? <Daily key="daily" data={data} /> : <Practice key="practice" data={data} />}
      </main>
    </div>
  )
}
