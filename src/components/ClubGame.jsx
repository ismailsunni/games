import { useMemo, useState } from 'react'
import AppHeader from './AppHeader'
import { PACKS, pick } from '../utils/clubs'

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

export function ShareButton({ text, className }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }
  return <button onClick={share} className={className}>{copied ? '✅ Copied!' : '📤 Share'}</button>
}

function Daily(props) {
  const { id, seed, pack, Game } = props
  const [date] = useState(today)
  const key = `${id}-${pack}-${date}`
  const answers = useMemo(() => pick(seed, pack, Date.parse(date) / 864e5), [seed, pack, date])
  return <Game pack={pack} answers={answers} initial={load(key) || []} onChange={(r) => save(key, r)} label={new Date(`${date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />
}

function Practice(props) {
  const { seed, pack, Game } = props
  const [game, setGame] = useState(() => ({ n: 0, answers: pick(seed, pack) }))
  return <Game key={game.n} pack={pack} answers={game.answers} onRestart={() => setGame({ n: game.n + 1, answers: pick(seed, pack) })} label="(practice)" />
}

// Page shell of the club games: header, pack picker, daily/practice switch and credits (children: extra credits).
export default function ClubGame({ id, seed, title, help, children, ...rest }) {
  const [mode, setMode] = useState('daily')
  const [pack, setPack] = useState(() => (PACKS[load(`${id}-pack`)] ? load(`${id}-pack`) : 'world'))
  const Mode = mode === 'daily' ? Daily : Practice
  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} title={title} />
      <main className="mx-auto max-w-5xl px-4 pt-3">
        <div className="mb-3 flex justify-between gap-2 text-sm">
          <select value={pack} onChange={(e) => { setPack(e.target.value); save(`${id}-pack`, e.target.value) }} aria-label="Club pack"
            className="min-w-0 rounded-lg border border-ink/10 bg-surface px-2 py-1.5 font-semibold text-ink">
            {Object.entries(PACKS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
          </select>
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-ink/10">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        <Mode key={`${mode}-${pack}`} id={id} seed={seed} pack={pack} {...rest} />
        <p className="py-3 pb-6 text-center text-xs text-ink/40">
          Logos: <a href="https://football-logos.cc" target="_blank" rel="noreferrer" className="underline hover:text-accent">football-logos.cc</a>{children}
        </p>
      </main>
    </div>
  )
}
