import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Modal sheet: slides up from the bottom on phones, centered on desktop. Esc / backdrop / buttons close it.
export default function Sheet({ title, onClose, done = 'Close', children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  })
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-ink/40 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="bg-paper w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 animate-slide-up">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-ink/40 hover:text-ink text-xl leading-none">✕</button>
        </div>
        <div className="help text-sm text-ink/80 space-y-2">{children}</div>
        <button onClick={onClose} className="mt-5 w-full bg-accent text-white font-bold py-2.5 rounded-xl hover:opacity-90">{done}</button>
      </div>
    </div>,
    document.body,
  )
}
