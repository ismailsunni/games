import { useState } from 'react'

// Build version + a button to check for a new deploy. A found update installs in the background, then the "Update available" toast appears.
const TEXT = {
  en: ['Check for update', 'Checking…', 'Up to date ✓', 'Update found, see below'],
  id: ['Cek pembaruan', 'Mengecek…', 'Sudah terbaru ✓', 'Ada pembaruan, lihat di bawah'],
}
export default function Version({ lang = 'en', className = '' }) {
  const [label, checking, latest, found] = TEXT[lang]
  const [status, setStatus] = useState(null)
  const check = async () => {
    setStatus(checking)
    const r = await navigator.serviceWorker?.getRegistration()
    await r?.update().catch(() => {})
    setStatus(r?.installing || r?.waiting ? found : latest)
  }
  return (
    <span className={`flex items-center gap-2 text-xs text-ink/50 ${className}`}>
      <span>v{import.meta.env.VITE_VERSION}</span>
      <button onClick={check} className="text-accent hover:underline">{status ?? label}</button>
    </span>
  )
}
