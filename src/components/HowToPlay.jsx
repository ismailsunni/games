import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// ❓ button + rules sheet. Opens by itself on the first visit to each game.
export default function HowToPlay({ children }) {
  const key = `help-seen-${location.pathname.split('/')[2]}`
  const [open, setOpen] = useState(() => !localStorage.getItem(key))
  const close = () => { setOpen(false); localStorage.setItem(key, '1') }

  useEffect(() => {
    if (!open) return
    const h = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close() } }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  })

  return (
    <>
      <button onClick={() => setOpen(true)} title="How to play" aria-label="How to play"
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 font-bold text-ink/70 hover:border-accent hover:text-accent">?</button>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-ink/40 backdrop-blur-sm sm:p-4" onClick={close}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
            className="bg-paper w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-bold text-ink">How to play</h2>
              <button onClick={close} aria-label="Close" className="text-ink/40 hover:text-ink text-xl leading-none">✕</button>
            </div>
            <div className="help text-sm text-ink/80 space-y-2">{children}</div>
            <button onClick={close} className="mt-5 w-full bg-accent text-white font-bold py-2.5 rounded-xl hover:opacity-90">Got it!</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
