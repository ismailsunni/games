import { useState } from 'react'
import Sheet from './Sheet'

// ❓ button + rules sheet. Opens by itself on the first visit to each game.
const TEXT = {
  en: ['How to play', 'Got it!', 'Check for update', 'Checking…', 'Up to date ✓', 'Update found, see below'],
  id: ['Cara main', 'Mengerti!', 'Cek pembaruan', 'Mengecek…', 'Sudah terbaru ✓', 'Ada pembaruan, lihat di bawah'],
}
export default function HowToPlay({ lang = 'en', children }) {
  const [title, done, checkLabel, checking, latest, found] = TEXT[lang]
  const key = `help-seen-${location.pathname.split('/')[2]}`
  const [open, setOpen] = useState(() => !localStorage.getItem(key))
  const [status, setStatus] = useState(null)
  const close = () => { setOpen(false); localStorage.setItem(key, '1') }
  // A found update installs in the background, then the "Update available" toast appears.
  const check = async () => {
    setStatus(checking)
    const r = await navigator.serviceWorker?.getRegistration()
    await r?.update().catch(() => {})
    setStatus(r?.installing || r?.waiting ? found : latest)
  }
  return (
    <>
      <button onClick={() => setOpen(true)} title={title} aria-label={title}
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 font-bold text-ink/70 hover:border-accent hover:text-accent">?</button>
      {open && (
        <Sheet title={title} done={done} onClose={close}>
          {children}
          <p className="!mt-4 pt-3 border-t border-ink/10 flex items-center justify-between gap-2 text-xs text-ink/50">
            <span>v{import.meta.env.VITE_VERSION}</span>
            <button onClick={check} className="text-accent hover:underline">{status ?? checkLabel}</button>
          </p>
        </Sheet>
      )}
    </>
  )
}
