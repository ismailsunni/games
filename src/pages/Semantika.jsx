import { useEffect, useMemo, useState } from 'react'
import { answers as answerText } from '../data/semantika.json'
import AppHeader from '../components/AppHeader'
import NextDaily from '../components/NextDaily'
import StatsButton from '../components/Stats'
import { useRecord } from '../utils/stats'

const DIM = 128
const TOP = 1000
const ANSWERS = answerText.split(' ')
const SORTS = {
  sim: ['Kemiripan', (a, b) => a.sim - b.sim],
  order: ['Urutan tebakan', (a, b) => a.n - b.n],
  alpha: ['A–Z', (a, b) => a.word.localeCompare(b.word)],
}

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

function dailyAnswer(date) {
  let h = 2166136261
  for (const ch of `semantika-${date}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ANSWERS[(h >>> 0) % ANSWERS.length]
}

async function loadModel() {
  const base = import.meta.env.BASE_URL
  const [text, buf] = await Promise.all([
    fetch(`${base}semantika/words.txt`).then((r) => r.text()),
    fetch(`${base}semantika/vectors.bin`).then((r) => r.arrayBuffer()),
  ])
  const words = text.split('\n')
  const vec = new Int8Array(buf)
  const norm = new Float32Array(words.length)
  for (let i = 0; i < words.length; i++) {
    let s = 0
    for (let d = i * DIM; d < (i + 1) * DIM; d++) s += vec[d] * vec[d]
    norm[i] = Math.sqrt(s)
  }
  return { words, vec, norm, index: new Map(words.map((w, i) => [w, i])) }
}

function target({ words, vec, norm, index }, answer) {
  const a = index.get(answer)
  const sims = new Float32Array(words.length)
  for (let i = 0; i < words.length; i++) {
    let s = 0
    for (let d = 0; d < DIM; d++) s += vec[i * DIM + d] * vec[a * DIM + d]
    sims[i] = (s / (norm[i] * norm[a])) * 100
  }
  const order = [...sims.keys()].sort((x, y) => sims[y] - sims[x]).slice(1, TOP + 1)
  return {
    answer,
    sims,
    order,
    rank: new Map(order.map((i, r) => [i, TOP - r])),
    nearest: order.slice(0, 10).map((i) => words[i]),
    marks: [order[0], order[9], order[TOP - 1]].map((i) => sims[i]),
  }
}

function Closeness({ g }) {
  if (g.word === g.answer) return <span className="font-semibold text-emerald-600">🎯 Ketemu!</span>
  if (!g.rank) return <span className="text-ink/40">{g.sim > 0 ? '😐 hangat-hangat kuku' : '🥶 dingin'}</span>
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-ink/10 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500" style={{ width: `${g.rank / 10}%` }} />
      </div>
      <span className="w-16 text-right tabular-nums text-ink/70">{g.rank}/{TOP}</span>
    </div>
  )
}

function Row({ g, latest }) {
  return (
    <tr>
      <td className="py-1.5 pr-2 text-ink/40 tabular-nums">{g.n}</td>
      <td className={`py-1.5 pr-2 font-semibold whitespace-nowrap ${latest ? 'text-accent' : 'text-ink'}`}>{g.word}{g.hint && ' 💡'}</td>
      <td className="py-1.5 pr-3 text-right tabular-nums text-ink">{g.sim.toFixed(2)}</td>
      <td className="py-1.5 w-1/2"><Closeness g={g} /></td>
    </tr>
  )
}

function ShareButton({ label, guesses, hints, won }) {
  const [copied, setCopied] = useState(false)
  const firstAt = (pred) => guesses.findIndex(pred) + 1 || '–'
  const text = [
    `🧠 Semantika ${label}`,
    (won ? `Ketemu dalam ${guesses.length} tebakan` : `Menyerah setelah ${guesses.length} tebakan`) + (hints ? ` (${hints} petunjuk)` : ''),
    `Tebakan pertama: ${guesses[0]?.sim.toFixed(2) ?? '–'}`,
    `Masuk 1000 teratas di tebakan #${firstAt((g) => g.rank)} · 10 teratas di #${firstAt((g) => g.rank > TOP - 10)}`,
    `${location.origin}/games/semantika`,
  ].join('\n')
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }
  return (
    <button onClick={share} className="bg-accent text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90">
      {copied ? '✅ Tersalin!' : '📤 Bagikan hasil'}
    </button>
  )
}

function Game({ model, answer, initial, onChange, date = null, onRestart, label }) {
  const t = useMemo(() => target(model, answer), [model, answer])
  const [state, setState] = useState({ words: [], hints: [], gaveUp: false, ...initial })
  const [input, setInput] = useState('')
  const [msg, setMsg] = useState('')
  const [[sortKey, desc], setSort] = useState(['sim', true])

  const guesses = state.words.map((word, n) => {
    const i = model.index.get(word)
    return { n: n + 1, word, answer, sim: t.sims[i], rank: t.rank.get(i), hint: state.hints.includes(word) }
  })
  const won = state.words.includes(answer)
  const over = won || state.gaveUp
  useRecord('semantika', date, over, won ? state.words.length : null)
  const latest = guesses.at(-1)

  function update(next) {
    setState(next)
    onChange?.(next)
  }

  // Reveal a word halfway between the best guess so far and the answer
  const best = Math.max(0, ...guesses.map((g) => g.rank || 0))
  let hintRank = Math.ceil((best + TOP) / 2)
  while (hintRank < TOP && state.words.includes(model.words[t.order[TOP - hintRank]])) hintRank++
  const hintWord = hintRank < TOP && model.words[t.order[TOP - hintRank]]

  function submit(e) {
    e.preventDefault()
    const word = input.trim().toLowerCase()
    setInput('')
    if (!word) return
    if (!model.index.has(word)) return setMsg(`“${word}” tidak ada di daftar kata`)
    if (state.words.includes(word)) return setMsg(`“${word}” sudah ditebak`)
    setMsg('')
    update({ ...state, words: [...state.words, word] })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/60">
        Kata terdekat skornya <b className="text-ink">{t.marks[0].toFixed(2)}</b>, terdekat ke-10{' '}
        <b className="text-ink">{t.marks[1].toFixed(2)}</b>, ke-1000 <b className="text-ink">{t.marks[2].toFixed(2)}</b>.
      </p>

      {over ? (
        <div className="rounded-2xl border border-ink/10 bg-surface p-4 space-y-3 text-center">
          <p className="font-display text-xl font-bold text-ink">
            {won ? `🎉 “${answer}” dalam ${guesses.length} tebakan!` : `Jawabannya “${answer}”`}
          </p>
          <p className="text-sm text-ink/60">Kata terdekat: {t.nearest.join(', ')}</p>
          {!onRestart && <div><NextDaily /></div>}
          <div className="flex flex-wrap justify-center gap-2">
            <ShareButton label={label} guesses={guesses} hints={state.hints.length} won={won} />
            {onRestart && <button onClick={onRestart} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent">Kata baru</button>}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tebak kata…"
            autoFocus
            autoCapitalize="none"
            autoComplete="off"
            className="flex-1 min-w-0 rounded-lg border border-ink/15 bg-surface px-4 py-2.5 text-ink outline-none focus:border-accent"
          />
          <button className="bg-accent text-white px-4 rounded-lg font-semibold hover:opacity-90">Tebak</button>
        </form>
      )}
      {msg && <p className="text-sm text-rose-500">{msg}</p>}

      {guesses.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-ink/40">
              <th className="pb-1 pr-2 font-semibold">#</th>
              <th className="pb-1 pr-2 font-semibold">Kata</th>
              <th className="pb-1 pr-3 font-semibold text-right">Kemiripan</th>
              <th className="pb-1 font-semibold">Kedekatan</th>
            </tr>
          </thead>
          <tbody>
            <Row g={latest} latest />
            {guesses.length > 1 && (
              <tr>
                <td colSpan={4} className="pt-3 pb-1 border-t border-ink/15 text-xs text-ink/40">
                  Urutkan:
                  {Object.entries(SORTS).map(([k, [name]]) => (
                    <button
                      key={k}
                      onClick={() => setSort([k, k === sortKey ? !desc : k === 'sim'])}
                      className={`ml-2 ${k === sortKey ? 'font-semibold text-accent' : 'hover:text-ink'}`}
                    >
                      {name}{k === sortKey && (desc ? ' ↓' : ' ↑')}
                    </button>
                  ))}
                </td>
              </tr>
            )}
            {guesses.filter((g) => g !== latest).sort((a, b) => SORTS[sortKey][1](a, b) * (desc ? -1 : 1)).map((g) => <Row key={g.word} g={g} />)}
          </tbody>
        </table>
      )}

      {!over && (
        <div className="flex justify-center gap-2 pt-2">
          <button
            onClick={() => update({ ...state, words: [...state.words, hintWord], hints: [...state.hints, hintWord] })}
            disabled={!hintWord}
            className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent disabled:opacity-40"
          >
            💡 Petunjuk
          </button>
          {guesses.length > 0 && (
            <button onClick={() => update({ ...state, gaveUp: true })} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent">Menyerah</button>
          )}
        </div>
      )}
    </div>
  )
}

function Daily({ model }) {
  const date = today()
  const key = `semantika-${date}`
  return <Game model={model} answer={dailyAnswer(date)} initial={load(key)} onChange={(s) => save(key, s)} date={date} label={date} />
}

function Practice({ model }) {
  const pick = () => ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
  const [answer, setAnswer] = useState(pick)
  return <Game key={answer} model={model} answer={answer} onRestart={() => setAnswer(pick())} label="(latihan)" />
}

const MODES = { daily: 'Harian', practice: 'Latihan', learn: 'Belajar' }

const help = (
  <>
    <p>Tebak kata rahasia. Setiap tebakan menunjukkan seberapa dekat <i>maknanya</i>, bukan ejaannya.</p>
    <ul>
      <li>Kata yang masuk 1000 terdekat dapat peringkat: 1000/1000 paling dekat.</li>
      <li>Yang lebih jauh ditandai 😐 hangat-hangat kuku atau 🥶 dingin.</li>
      <li>Buntu? Minta kata petunjuk.</li>
    </ul>
    <p>Harian: kata yang sama untuk semua orang hari ini. Latihan: sepuasnya.</p>
  </>
)

export default function Semantika() {
  const [model, setModel] = useState(null)
  const [mode, setMode] = useState('daily')

  useEffect(() => { loadModel().then(setModel) }, [])

  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} lang="id" title="🧠 Semantika"><StatsButton id="semantika" low canFail note="Skor = jumlah tebakan sampai ketemu (makin sedikit makin baik); menyerah dihitung kalah." /></AppHeader>
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-8 space-y-4">
        <div className="flex justify-end">
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{MODES[m]}</button>
            ))}
          </div>
        </div>
        {!model ? <p className="text-ink/50 py-16 text-center">Memuat makna kata…</p>
          : mode === 'daily' ? <Daily model={model} /> : <Practice model={model} />}
        <p className="pt-6 text-center text-xs text-ink/40">
          Vektor kata:{' '}
          <a href="https://fasttext.cc/docs/en/crawl-vectors.html" className="underline hover:text-accent">fastText cc.id.300</a> (CC BY-SA 3.0)
          {' '}· Kata dari KBBI (Badan Bahasa, Kemendikbudristek) via{' '}
          <a href="https://github.com/damzaky/kumpulan-kata-bahasa-indonesia-KBBI" className="underline hover:text-accent">damzaky/kumpulan-kata-bahasa-indonesia-KBBI</a>
          {' '}· Frekuensi kata:{' '}
          <a href="https://github.com/hermitdave/FrequencyWords" className="underline hover:text-accent">hermitdave/FrequencyWords</a> (CC BY-SA 4.0)
        </p>
      </main>
    </div>
  )
}
