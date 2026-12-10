import { useState } from 'react'
import Sheet from './Sheet'

// ❓ button + rules sheet. Opens by itself on the first visit to each game.
export default function HowToPlay({ children }) {
  const key = `help-seen-${location.pathname.split('/')[2]}`
  const [open, setOpen] = useState(() => !localStorage.getItem(key))
  const close = () => { setOpen(false); localStorage.setItem(key, '1') }
  return (
    <>
      <button onClick={() => setOpen(true)} title="How to play" aria-label="How to play"
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 font-bold text-ink/70 hover:border-accent hover:text-accent">?</button>
      {open && <Sheet title="How to play" done="Got it!" onClose={close}>{children}</Sheet>}
    </>
  )
}
