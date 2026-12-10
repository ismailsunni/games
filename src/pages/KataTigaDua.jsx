import { useEffect, useMemo, useState } from 'react'
import AppHeader from '../components/AppHeader'
import NextDaily from '../components/NextDaily'
import StatsButton from '../components/Stats'
import { useRecord } from '../utils/stats'

const BOARDS = 32
const MAX = 37
const KEYS = ['qwertyuiop', 'asdfghjkl', '↵zxcvbnm⌫']
const RANK = { x: 1, y: 2, g: 3 }
const PALETTE = {
  normal: { g: 'bg-emerald-500', y: 'bg-amber-400', x: 'bg-ink/30' },
  cb: { g: 'bg-orange-500', y: 'bg-sky-500', x: 'bg-ink/30' },
}
const tile = (C, s) => (s === 'x' ? 'bg-ink/25 text-ink/70' : `${C[s]} text-white`)
const SETTINGS = [['hideSolved', 'Sembunyikan yang selesai'], ['hints', 'Huruf diketahui'], ['assist', 'Bantuan'], ['timer', 'Waktu'], ['cb', 'Buta warna']]
const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

function pick(pool, seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const out = new Set()
  while (out.size < BOARDS) out.add(pool[Math.floor(rand() * pool.length)])
  return [...out]
}

function evaluate(guess, answer) {
  const res = Array(5).fill('x')
  const left = {}
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) res[i] = 'g'
    else left[answer[i]] = (left[answer[i]] || 0) + 1
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] !== 'g' && left[guess[i]] > 0) { res[i] = 'y'; left[guess[i]]-- }
  }
  return res
}

function Board({ idx, answer, guesses, evals, solvedAt, input, over, focused, onSelect, hints, left, C }) {
  const rows = solvedAt >= 0 ? guesses.slice(0, solvedAt + 1) : guesses
  const known = [0, 1, 2, 3, 4].map((i) => guesses.find((_, r) => evals[r][i] === 'g')?.[i])
  const cell = 'aspect-square flex items-center justify-center rounded-sm font-bold uppercase text-[9px] sm:text-xs'
  return (
    <div
      id={`board-${idx}`}
      onClick={onSelect}
      className={`rounded-md p-0.5 sm:p-1 border ${focused ? 'ring-2 ring-accent' : ''} ${solvedAt >= 0 ? 'border-emerald-500/50 opacity-60' : 'border-ink/10 bg-surface cursor-pointer'}`}
    >
      <div className="flex justify-between px-0.5 text-[9px] sm:text-[10px] leading-tight text-ink/40">
        <span>{idx + 1}</span>
        <span>{solvedAt >= 0 ? `✓${solvedAt + 1}` : left != null ? `sisa ${left}` : ''}</span>
      </div>
      <div className="grid grid-cols-5 gap-px">
        {rows.map((g, r) => [...g].map((c, i) => (
          <div key={`${r}${i}`} className={`${cell} ${tile(C, evals[r][i])}`}>{c}</div>
        )))}
        {solvedAt < 0 && !over && [...input.padEnd(5)].map((c, i) => {
          const h = c === ' ' && hints && known[i]
          return <div key={`in${i}`} className={`${cell} border border-ink/20 ${h ? 'text-ink/30' : 'text-ink'}`}>{h || c}</div>
        })}
        {solvedAt < 0 && over && [...answer].map((c, i) => (
          <div key={`ans${i}`} className={`${cell} bg-rose-500 text-white`}>{c}</div>
        ))}
      </div>
    </div>
  )
}

function Key({ k, marks, solid, C, onKey }) {
  const wide = k === '↵' || k === '⌫'
  return (
    <button
      onClick={() => onKey(k)}
      className={`relative h-12 ${wide ? 'flex-[1.5] text-lg' : 'flex-1'} rounded-md overflow-hidden font-bold uppercase ${solid ? tile(C, solid) : 'bg-ink/10 text-ink'}`}
    >
      {marks && (
        <span className="absolute inset-0 grid grid-cols-8 grid-rows-4">
          {marks.map((m, i) => <span key={i} className={m ? C[m] : ''} />)}
        </span>
      )}
      <span className={`relative ${solid ? '' : '[text-shadow:0_0_3px_rgb(var(--paper))]'}`}>{k}</span>
    </button>
  )
}

function ShareButton({ label, answers, solvedAt, used, won, time }) {
  const [copied, setCopied] = useState(false)
  const keycap = (n) => [...String(n).padStart(2, '0')].map((d) => `${d}️⃣`).join('')
  const cells = answers.map((_, b) => (solvedAt[b] >= 0 ? keycap(solvedAt[b] + 1) : '🟥🟥'))
  const rows = [0, 8, 16, 24].map((i) => cells.slice(i, i + 8).join(' '))
  const solved = solvedAt.filter((s) => s >= 0).length
  const text = `🇮🇩 KataTigaDua ${label}\n${solved}/${BOARDS} · ${won ? used : 'X'}/${MAX}${time ? ` · ⏱ ${time}` : ''}\n${rows.join('\n')}\n${location.origin}/games/katatigadua`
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

function Game({ words, pool, answers, initial = {}, onChange, date = null, onRestart, label, settings }) {
  const [guesses, setGuesses] = useState(initial.guesses || [])
  const [times, setTimes] = useState({ start: initial.start ?? null, end: initial.end ?? null })
  const [input, setInput] = useState('')
  const [toast, setToast] = useState('')
  const [focus, setFocus] = useState(null)
  const [now, setNow] = useState(Date.now)
  const C = settings.cb ? PALETTE.cb : PALETTE.normal

  const evals = useMemo(() => answers.map((a) => guesses.map((g) => evaluate(g, a))), [answers, guesses])
  const solvedAt = answers.map((a) => guesses.indexOf(a))
  const solved = solvedAt.filter((s) => s >= 0).length
  const won = solved === BOARDS
  const over = won || guesses.length >= MAX
  useRecord('katatigadua', date, over, solved)
  const open = answers.map((_, b) => b).filter((b) => solvedAt[b] < 0)

  const cands = useMemo(() => settings.assist && answers.map((a, b) => {
    const pats = evals[b].map((e) => e.join(''))
    return pool.filter((w) => guesses.every((g, r) => evaluate(g, w).join('') === pats[r]))
  }), [settings.assist, answers, evals, pool, guesses])

  useEffect(() => {
    if (!times.start || times.end) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [times])
  const time = times.start ? fmt((times.end ?? now) - times.start) : '0:00'

  const keyMarks = {}
  answers.forEach((_, b) => {
    if (solvedAt[b] >= 0) return
    guesses.forEach((g, r) => [...g].forEach((c, i) => {
      keyMarks[c] ??= Array(BOARDS).fill(null)
      const s = evals[b][r][i]
      if (RANK[s] > (RANK[keyMarks[c][b]] || 0)) keyMarks[c][b] = s
    }))
  })

  function flash(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 1500)
  }

  function select(b) {
    setFocus(b)
    if (b != null) document.getElementById(`board-${b}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  function move(d) {
    if (!open.length) return
    const i = open.indexOf(focus)
    select(open[i < 0 ? 0 : Math.min(Math.max(i + d, 0), open.length - 1)])
  }

  function fill() {
    if (!cands) return
    const b = focus ?? open.reduce((best, b) => (best == null || cands[b].length < cands[best].length ? b : best), null)
    if (b == null) return
    setFocus(b)
    setInput(cands[b][0] || '')
  }

  function onKey(k) {
    if (over) return
    if (k === '⌫') return setInput((s) => s.slice(0, -1))
    if (k === '↵') {
      if (input.length < 5) return flash('Hurufnya kurang')
      if (!words.has(input)) return flash('Tidak ada di daftar kata')
      const next = [...guesses, input]
      const t = Date.now()
      const nextTimes = { start: times.start ?? t, end: next.length >= MAX || answers.every((a) => next.includes(a)) ? t : null }
      setGuesses(next)
      setTimes(nextTimes)
      setInput('')
      if (focus != null && answers[focus] === input) setFocus(open.find((b) => b > focus && answers[b] !== input) ?? open.find((b) => answers[b] !== input) ?? null)
      onChange?.({ guesses: next, ...nextTimes })
      return
    }
    if (input.length < 5) setInput((s) => s + k)
  }

  useEffect(() => {
    const handler = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const cols = window.innerWidth >= 640 ? 8 : 4
      const nav = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }
      if (e.key === 'Enter') onKey('↵')
      else if (e.key === 'Backspace') onKey('⌫')
      else if (e.key === 'Escape') setFocus(null)
      else if (e.key === 'Tab' && cands) { e.preventDefault(); fill() }
      else if (nav[e.key]) { e.preventDefault(); move(nav[e.key]) }
      else if (/^[a-z]$/i.test(e.key)) onKey(e.key.toLowerCase())
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  return (
    <>
      <div className="flex items-center justify-between text-sm text-ink/60 mb-3">
        <span>Papan <b className="text-ink">{solved}/{BOARDS}</b></span>
        {settings.timer && <span>⏱ <b className="text-ink tabular-nums">{time}</b></span>}
        <span>Tebakan <b className="text-ink">{guesses.length}/{MAX}</b></span>
      </div>

      {over && (
        <div className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4 text-center space-y-3">
          <p className="font-display text-xl font-bold text-ink">
            {won ? `🎉 Ke-32 kata selesai dalam ${guesses.length} tebakan!` : `😵 ${solved}/32 selesai`}
          </p>
          {!onRestart && <div><NextDaily /></div>}
          <div className="flex flex-wrap justify-center gap-2">
            <ShareButton label={label} answers={answers} solvedAt={solvedAt} used={guesses.length} won={won} time={settings.timer && time} />
            {onRestart && <button onClick={onRestart} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent">Main lagi</button>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 sm:grid-cols-8 items-start gap-1 sm:gap-2 pb-4">
        {answers.map((a, b) => (settings.hideSolved && !over && solvedAt[b] >= 0 ? null : (
          <Board
            key={a} idx={b} answer={a} guesses={guesses} evals={evals[b]} solvedAt={solvedAt[b]} input={input} over={over}
            focused={focus === b} onSelect={() => solvedAt[b] < 0 && !over && setFocus(focus === b ? null : b)}
            hints={settings.hints} left={cands && solvedAt[b] < 0 ? cands[b].length : null} C={C}
          />
        )))}
      </div>

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-ink text-paper px-4 py-2 rounded-lg text-sm font-semibold shadow-lg">{toast}</div>
      )}

      {!over && (
        <div className="sticky bottom-0 -mx-4 px-2 py-2 bg-paper/95 backdrop-blur border-t border-ink/10 space-y-1.5">
          {(focus != null || cands) && (
            <div className="flex items-center justify-center gap-2 text-xs text-ink/60">
              {focus != null && <span>Papan <b className="text-ink">#{focus + 1}</b>{cands && ` · ${cands[focus].length} kemungkinan`}</span>}
              {cands && <button onClick={fill} className="px-2 py-0.5 rounded border border-ink/20 font-semibold text-ink hover:border-accent">🪄 Isi otomatis (Tab)</button>}
              {focus != null && <button onClick={() => setFocus(null)} className="px-2 py-0.5 rounded border border-ink/20 text-ink hover:border-accent">✕</button>}
            </div>
          )}
          {KEYS.map((row) => (
            <div key={row} className="flex gap-1 max-w-xl mx-auto">
              {[...row].map((k) => (
                <Key key={k} k={k} C={C} onKey={onKey}
                  marks={focus == null ? keyMarks[k] : null} solid={focus != null ? keyMarks[k]?.[focus] : null} />
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Daily({ data, settings }) {
  const date = today()
  const key = `katatigadua-${date}`
  const answers = useMemo(() => pick(data.answers, `kata-${date}`), [data, date])
  const saved = load(key)
  return (
    <Game words={data.valid} pool={data.answers} answers={answers} initial={Array.isArray(saved) ? { guesses: saved } : saved || {}}
      onChange={(s) => save(key, s)} date={date} label={date} settings={settings} />
  )
}

function Practice({ data, settings }) {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const answers = useMemo(() => pick(data.answers, seed), [data, seed])
  return <Game key={seed} words={data.valid} pool={data.answers} answers={answers} onRestart={() => setSeed(String(Math.random()))} label="(latihan)" settings={settings} />
}

const MODES = { daily: 'Harian', practice: 'Latihan', learn: 'Belajar' }

const help = (
  <>
    <p>Pecahkan {BOARDS} kata lima huruf sekaligus dalam {MAX} tebakan. Setiap tebakan masuk ke semua papan.</p>
    <ul>
      <li>🟩 huruf benar, posisi benar · 🟨 ada di kata, posisi salah · ⬜ tidak ada di kata</li>
      <li>Ketuk sebuah papan (atau pakai tombol panah) untuk melihat warnanya di keyboard.</li>
      <li>Pengaturan: sembunyikan papan yang selesai, tampilkan huruf yang sudah diketahui, bantuan, waktu, atau warna untuk buta warna.</li>
    </ul>
  </>
)

export default function KataTigaDua() {
  const [data, setData] = useState(null)
  const [mode, setMode] = useState('daily')
  const [settings, setSettings] = useState(() => ({ hints: true, timer: true, ...load('katatigadua-settings') }))
  const toggle = (k) => setSettings((s) => { const n = { ...s, [k]: !s[k] }; save('katatigadua-settings', n); return n })

  useEffect(() => {
    import('../data/kata5.json').then(({ default: d }) => {
      const answers = d.answers.split(' ')
      setData({ answers, valid: new Set([...d.valid.split(' '), ...answers]) })
    })
  }, [])

  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} lang="id" title="🇮🇩 KataTigaDua"><StatsButton id="katatigadua" max={BOARDS} note={`Skor = kata yang terpecahkan, dari ${BOARDS}.`} /></AppHeader>
      <main className="max-w-5xl mx-auto px-4 pt-4">
        <div className="flex justify-end mb-3">
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{MODES[m]}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3 text-xs">
          {SETTINGS.map(([k, name]) => (
            <button key={k} onClick={() => toggle(k)} className={`px-2.5 py-1 rounded-full border font-semibold ${settings[k] ? 'border-accent text-accent' : 'border-ink/15 text-ink/50'}`}>
              {settings[k] ? '✓ ' : ''}{name}
            </button>
          ))}
        </div>
        {!data ? <p className="text-ink/50 py-16 text-center">Memuat kata…</p>
          : mode === 'daily' ? <Daily data={data} settings={settings} /> : <Practice data={data} settings={settings} />}
        <p className="py-6 text-center text-xs text-ink/40">
          Kata dari KBBI (Badan Bahasa, Kemendikbudristek) via{' '}
          <a href="https://github.com/damzaky/kumpulan-kata-bahasa-indonesia-KBBI" className="underline hover:text-accent">damzaky/kumpulan-kata-bahasa-indonesia-KBBI</a>
          {' '}· Frekuensi kata:{' '}
          <a href="https://github.com/hermitdave/FrequencyWords" className="underline hover:text-accent">hermitdave/FrequencyWords</a> (CC BY-SA 4.0)
        </p>
      </main>
    </div>
  )
}
