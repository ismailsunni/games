import HomeLink from './HomeLink'
import HowToPlay from './HowToPlay'

// Shared page header: home link, optional back button, title, optional actions, and an optional ❓ rules sheet.
export default function AppHeader({ title, back, help, lang, children }) {
  return (
    <header className="app-header shrink-0">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <HomeLink />
        {back}
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold text-ink sm:text-xl">{title}</h1>
        {children}
        {help && <HowToPlay lang={lang}>{help}</HowToPlay>}
      </div>
    </header>
  )
}
