import HomeLink from './HomeLink'

// Shared page header: home link, optional back button, title, and optional actions on the right.
export default function AppHeader({ title, back, children }) {
  return (
    <header className="app-header shrink-0">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <HomeLink />
        {back}
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold text-ink sm:text-xl">{title}</h1>
        {children}
      </div>
    </header>
  )
}
