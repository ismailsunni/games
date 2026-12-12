import { useState } from 'react'

// Build version + a button to check for a new deploy and apply it in place.
const TEXT = {
  en: ['Check for update', 'Checking…', 'Up to date ✓', 'Update now'],
  id: ['Cek pembaruan', 'Mengecek…', 'Sudah terbaru ✓', 'Perbarui sekarang'],
}
export default function Version({ lang = 'en', className = '' }) {
  const [label, checking, latest, updateNow] = TEXT[lang]
  const [status, setStatus] = useState(null)
  const [waiting, setWaiting] = useState(null)
  const check = async () => {
    setStatus(checking)
    const r = await navigator.serviceWorker?.getRegistration()
    await r?.update().catch(() => {})
    const sw = r?.installing
    if (sw) await new Promise((done) => sw.addEventListener('statechange', () => sw.state !== 'installing' && done()))
    setWaiting(r?.waiting ?? null)
    setStatus(r?.waiting ? null : latest)
  }
  const apply = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload())
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }
  return (
    <span className={`flex items-center gap-2 text-xs text-ink/50 ${className}`}>
      <span>v{import.meta.env.VITE_VERSION}</span>
      {waiting
        ? <button onClick={apply} className="bg-accent text-white px-2.5 py-1 rounded-lg font-semibold hover:opacity-90">{updateNow}</button>
        : <button onClick={check} className="text-accent hover:underline">{status ?? label}</button>}
    </span>
  )
}
