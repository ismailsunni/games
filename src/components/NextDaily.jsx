import { useEffect, useState } from 'react'

const TEXT = { id: ['⏳ Berikutnya', '✨ Teka-teki baru sudah ada!'], en: ['⏳ Next puzzle in', '✨ New puzzle is out!'] }
const day = (t) => new Date(t).toLocaleDateString('en-CA')

// Countdown to the next daily puzzle (local midnight); once it's out, a button reloads into it.
export default function NextDaily({ lang = 'id' }) {
  const [start] = useState(Date.now)
  const [now, setNow] = useState(start)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const [wait, ready] = TEXT[lang]
  if (day(now) !== day(start)) return <button onClick={() => location.reload()} className="bg-accent text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90">{ready}</button>
  const end = new Date(start).setHours(24, 0, 0, 0)
  const s = Math.max(0, Math.ceil((end - now) / 1000))
  const hms = [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':')
  return <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-lg bg-surface px-3 py-2 text-sm text-ink/70">{wait}&nbsp;<b className="tabular-nums text-ink">{hms}</b></span>
}
