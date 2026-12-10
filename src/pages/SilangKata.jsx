import { useEffect, useMemo, useState } from 'react'
import AppHeader from '../components/AppHeader'
import NextDaily from '../components/NextDaily'
import Sheet from '../components/Sheet'
import StatsButton from '../components/Stats'
import { useRecord } from '../utils/stats'

// A small crossword of Indonesian kata dasar with its letters scrambled: swap tiles to fix it.
const SIZE = 7
const SPARE = 6 // swaps allowed on top of par
const TARGET = 6 // words per puzzle
const LENS = [4, 5, 5, 6, 7]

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

// Cells for `word` at (r, c), or null if it breaks crossword rules (touching words, no or full overlap).
function place(grid, dirs, word, r, c, down, first) {
  const [dr, dc] = down ? [1, 0] : [0, 1]
  const endR = r + dr * (word.length - 1), endC = c + dc * (word.length - 1)
  if (endR >= SIZE || endC >= SIZE) return null
  const at = (rr, cc) => (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE ? null : grid[rr * SIZE + cc])
  if (at(r - dr, c - dc) || at(endR + dr, endC + dc)) return null
  const bit = down ? 2 : 1
  const cells = []
  let crossings = 0
  for (let i = 0; i < word.length; i++) {
    const rr = r + dr * i, cc = c + dc * i, idx = rr * SIZE + cc
    if (grid[idx]) {
      if (grid[idx] !== word[i] || dirs[idx] & bit) return null
      crossings++
    } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return null
    cells.push(idx)
  }
  if (first ? crossings > 0 : crossings === 0 || crossings === word.length) return null
  return cells
}

function buildGrid(byLen, rand) {
  const grid = Array(SIZE * SIZE).fill(null)
  const dirs = Array(SIZE * SIZE).fill(0)
  const words = []
  const add = (word, cells, down) => {
    cells.forEach((idx, i) => { grid[idx] = word[i]; dirs[idx] |= down ? 2 : 1 })
    words.push({ word, cells })
  }
  const any = () => { const p = byLen[LENS[Math.floor(rand() * LENS.length)]]; return p[Math.floor(rand() * p.length)] }

  const first = byLen[6][Math.floor(rand() * byLen[6].length)]
  const row = 1 + Math.floor(rand() * (SIZE - 2))
  add(first, place(grid, dirs, first, row, Math.floor(rand() * (SIZE - first.length + 1)), false, true), false)
  for (let tries = 0; tries < 400 && words.length < TARGET; tries++) {
    const w = any()
    if (words.some((x) => x.word === w)) continue
    const options = []
    for (const down of [false, true])
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++) {
          const cells = place(grid, dirs, w, r, c, down, false)
          if (cells) options.push([cells, down])
        }
    if (options.length) add(w, ...options[Math.floor(rand() * options.length)])
  }
  return { grid, words }
}

// Swaps a greedy solver needs: fix two tiles per swap where possible, else one.
function countSwaps(start, solution) {
  const g = [...start]
  for (let swaps = 0; ; swaps++) {
    const wrong = g.flatMap((l, i) => (l && l !== solution[i] ? [i] : []))
    if (!wrong.length) return swaps
    const i = wrong[0]
    const j = wrong.find((k) => g[k] === solution[i] && g[i] === solution[k]) ?? wrong.find((k) => g[k] === solution[i]);
    [g[i], g[j]] = [g[j], g[i]]
  }
}

function makePuzzle(byLen, seed) {
  const rand = rng(seed)
  let best = buildGrid(byLen, rand)
  for (let i = 0; i < 30 && best.words.length < TARGET; i++) {
    const next = buildGrid(byLen, rand)
    if (next.words.length > best.words.length) best = next
  }
  const solution = best.grid
  const cells = solution.flatMap((l, i) => (l ? [i] : []))
  // Keep about a fifth of the tiles in place, shuffle the rest.
  const movable = cells.filter(() => rand() > 0.2)
  let start = solution
  for (let i = 0; i < 20; i++) {
    const letters = movable.map((idx) => solution[idx])
    for (let k = letters.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [letters[k], letters[j]] = [letters[j], letters[k]]
    }
    start = [...solution]
    movable.forEach((idx, k) => (start[idx] = letters[k]))
    if (cells.filter((idx) => start[idx] !== solution[idx]).length >= movable.length * 0.8) break
  }
  return { solution, start, words: best.words, par: countSwaps(start, solution) }
}

// Green: right place. Yellow: belongs elsewhere in a word through this tile. Gray: belongs in another word.
function colorsOf(grid, { solution, words }) {
  const colors = grid.map((l, i) => (!l ? null : l === solution[i] ? 'green' : 'gray'))
  for (const { cells } of words) {
    const open = cells.filter((i) => colors[i] !== 'green')
    const left = open.map((i) => solution[i])
    for (const i of open) {
      const k = left.indexOf(grid[i])
      if (k < 0) continue
      left.splice(k, 1)
      colors[i] = 'yellow'
    }
  }
  return colors
}

const TILE = { green: 'bg-green-600 text-white border-green-800', yellow: 'bg-amber-400 text-ink border-amber-600', gray: 'bg-surface text-ink border-ink/20' }
const EMOJI = { green: '🟩', yellow: '🟨', gray: '⬜' }

function Game({ puzzle, storageKey, date = null, label, onRestart }) {
  const [state, setState] = useState(() => (storageKey && load(storageKey)) || { grid: puzzle.start, swaps: 0 })
  const [sel, setSel] = useState(null)
  const [hidden, setHidden] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (storageKey) save(storageKey, state) }, [storageKey, state])

  const { grid, swaps } = state
  const colors = colorsOf(grid, puzzle)
  const left = puzzle.par + SPARE - swaps
  const solved = grid.every((l, i) => l === puzzle.solution[i])
  const won = solved && left >= 0 // solving after running out still counts as a loss
  const over = solved || (left <= 0 && !state.continued)
  useRecord('silangkata', date, solved || left <= 0, won ? Math.min(SPARE, left) : null)

  function tap(i) {
    if (over || colors[i] === 'green') return
    if (sel == null || sel === i) return setSel(sel === i ? null : i)
    const next = [...grid];
    [next[sel], next[i]] = [next[i], next[sel]]
    setSel(null)
    setHidden(false)
    setState({ ...state, grid: next, swaps: swaps + 1 })
  }

  async function share() {
    const rows = Array.from({ length: SIZE }, (_, r) => colors.slice(r * SIZE, r * SIZE + SIZE).map((c) => EMOJI[c] ?? '⬛').join(''))
    const result = won ? `${'⭐'.repeat(Math.min(SPARE, left)) || '✅'} sisa ${left} tukar` : '💥 Jatah tukar habis'
    const text = `🧩 SilangKata ${label}\n${result}\n${rows.join('\n')}\n${location.origin}/games/silangkata`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  const btn = 'flex-1 py-2.5 rounded-xl font-semibold'
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-sm text-ink/60" aria-live="polite">
        {left >= 0 ? <>sisa <b className="text-ink tabular-nums">{left}</b> tukar</> : <>lebih <b className="text-red-600 tabular-nums">{-left}</b> tukar · dihitung kalah</>}
        {over && hidden && <> · <button onClick={() => setHidden(false)} className="text-accent hover:underline">Lihat hasil</button></>}
      </p>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}>
        {grid.map((l, i) => l ? (
          <button key={i} onClick={() => tap(i)} disabled={over || colors[i] === 'green'}
            className={`w-11 h-11 sm:w-14 sm:h-14 rounded-lg border-b-4 font-display text-xl sm:text-2xl font-bold uppercase transition-transform ${TILE[colors[i]]} ${sel === i ? 'ring-4 ring-accent scale-105' : ''}`}>
            {l}
          </button>
        ) : <span key={i} className="w-11 h-11 sm:w-14 sm:h-14" />)}
      </div>
      {over && !onRestart && <NextDaily />}
      {over && !hidden && (
        <Sheet title={won ? `🎉 Beres, sisa ${left} tukar!` : solved ? '🧩 Beres, tapi lewat batas' : '💥 Jatah tukar habis!'} done="Tutup" onClose={() => setHidden(true)}>
          <p>Kata-katanya (ketuk untuk melihat di KBBI):</p>
          <ul className="!list-none !pl-0 flex flex-wrap gap-2">
            {puzzle.words.map(({ word }) => (
              <li key={word}><a href={`https://kbbi.kemendikdasmen.go.id/entri/${word}`} target="_blank" rel="noreferrer" className="inline-block rounded-full border border-ink/20 px-3 py-1 font-semibold uppercase text-ink hover:border-accent">{word}</a></li>
            ))}
          </ul>
          {!onRestart && <p className="text-center"><NextDaily /></p>}
          <div className="flex gap-2 pt-2">
            <button onClick={share} className={`${btn} border-2 border-ink/20 text-ink`}>{copied ? '✅ Tersalin!' : '📤 Bagikan'}</button>
            {!solved && <button onClick={() => { setState({ ...state, continued: true }); setHidden(true) }} className={`${btn} border-2 border-ink/20 text-ink`}>Lanjut main</button>}
            {onRestart && <button onClick={onRestart} className={`${btn} bg-ink text-paper`}>Teka-teki baru</button>}
          </div>
        </Sheet>
      )}
    </div>
  )
}

function Daily({ byLen }) {
  const date = today()
  const puzzle = useMemo(() => makePuzzle(byLen, `silang-${date}`), [byLen, date])
  return <Game puzzle={puzzle} storageKey={`silangkata-${date}`} date={date} label={date} />
}

function Practice({ byLen }) {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const puzzle = useMemo(() => makePuzzle(byLen, seed), [byLen, seed])
  return <Game key={seed} puzzle={puzzle} label="(latihan)" onRestart={() => setSeed(String(Math.random()))} />
}

const MODES = { daily: 'Harian', practice: 'Latihan', learn: 'Belajar' }

const help = (
  <>
    <p>Teka-teki silang kecil dari kata dasar, tapi hurufnya teracak. Ketuk dua ubin untuk menukarnya, dan rapikan sebelum jatah tukar habis.</p>
    <ul>
      <li>🟩 posisi benar (terkunci) · 🟨 milik posisi lain di kata yang melewati ubin ini · ⬜ milik kata lain</li>
      <li>Jatah tukar = jumlah minimum yang dibutuhkan + {SPARE} cadangan. Sisa cadangan = ⭐.</li>
    </ul>
    <p className="text-ink/50">Terinspirasi dari <a href="https://crosswordle.com/" target="_blank" rel="noreferrer" className="underline hover:text-accent">Crosswordle</a>.</p>
  </>
)

export default function SilangKata() {
  const [mode, setMode] = useState('daily')
  const [byLen, setByLen] = useState(null)
  useEffect(() => {
    Promise.all([import('../data/kata5.json'), import('../data/semantika.json'), import('../data/acakkata.json')]).then(([{ default: k }, { default: s }, { default: a }]) => {
      const affixed = new Set(a.affixed.split(' '))
      const out = {}
      for (const w of [...k.answers.split(' '), ...s.answers.split(' ')]) if (/^[a-z]{4,7}$/.test(w) && !affixed.has(w)) (out[w.length] ??= new Set()).add(w)
      for (const n in out) out[n] = [...out[n]]
      setByLen(out)
    })
  }, [])

  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} lang="id" title="🧩 SilangKata"><StatsButton id="silangkata" max={SPARE} canFail note={`Skor = sisa tukar cadangan (0–${SPARE}); kehabisan jatah dihitung kalah.`} /></AppHeader>
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        <div className="flex justify-end mb-4">
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{MODES[m]}</button>
            ))}
          </div>
        </div>
        {!byLen ? <p className="text-center text-ink/50">Memuat kata…</p>
          : mode === 'daily' ? <Daily key="daily" byLen={byLen} /> : <Practice key="practice" byLen={byLen} />}
      </main>
    </div>
  )
}
