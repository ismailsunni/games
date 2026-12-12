import { useState } from 'react'
import Sheet from './Sheet'
import Version from './Version'

// ❓ button + rules sheet. Opens by itself on the first visit to each game.
const TEXT = { en: ['How to play', 'Got it!'], id: ['Cara main', 'Mengerti!'] }
export default function HowToPlay({ lang = 'en', children }) {
  const [title, done] = TEXT[lang]
  const key = `help-seen-${location.pathname.split('/')[2]}`
  const [open, setOpen] = useState(() => !localStorage.getItem(key))
  const close = () => { setOpen(false); localStorage.setItem(key, '1') }
  return (
    <>
      <button onClick={() => setOpen(true)} title={title} aria-label={title}
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 font-bold text-ink/70 hover:border-accent hover:text-accent">?</button>
      {open && (
        <Sheet title={title} done={done} onClose={close}>
          {children}
          <Version lang={lang} className="!mt-4 pt-3 border-t border-ink/10 justify-between" />
        </Sheet>
      )}
    </>
  )
}
