import { useEffect, useRef, useState } from 'react'

// Ticks down from `secs` on mount; remount (via key) to restart. Calls onEnd once at 0.
export default function Countdown({ secs, onEnd, className = '' }) {
  const [left, setLeft] = useState(secs)
  const endRef = useRef(onEnd)
  useEffect(() => { endRef.current = onEnd })
  useEffect(() => {
    const end = Date.now() + secs * 1000
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setLeft(l)
      if (!l) { clearInterval(id); endRef.current() }
    }, 200)
    return () => clearInterval(id)
  }, [secs])
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg font-bold tabular-nums text-sm ${left <= 5 ? 'bg-red-500 text-white' : 'bg-surface text-ink'} ${className}`}>
      ⏱ {left}s
    </span>
  )
}
