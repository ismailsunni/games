import { useState } from 'react'
import { useTheme } from '../hooks/useTheme'
import Version from '../components/Version'
import { games, requestUrl } from '../data/games'

const categories = ['All', ...new Set(games.map((g) => g.category))]

function GameCard({ game, large }) {
  const off = !!game.unavailable
  const Card = off ? 'div' : 'a'
  return (
    <Card
      href={off ? undefined : game.href}
      className={`group flex flex-row sm:flex-col bg-white border border-ink/10 rounded-2xl overflow-hidden shadow-sm transition-all duration-200 ${off ? '' : 'hover:shadow-lg hover:-translate-y-0.5 hover:border-ink/20'}`}
    >
      <div className={`relative shrink-0 w-24 sm:w-auto bg-gradient-to-br ${game.tile} ${large ? 'sm:h-36' : 'sm:h-28'} flex items-center justify-center ${off ? 'grayscale opacity-50' : ''}`}>
        <span className={`text-4xl ${large ? 'sm:text-6xl' : 'sm:text-5xl'} drop-shadow-md transition-transform duration-200 group-hover:scale-110`}>
          {game.emoji}
        </span>
        {(game.badge || off) && (
          <span className="absolute top-2 left-2 sm:left-auto sm:top-3 sm:right-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-sm">
            {off ? 'On request' : game.badge}
          </span>
        )}
      </div>
      <div className="flex flex-col flex-1 min-w-0 p-4 sm:p-5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/40 mb-1">{game.category}</div>
        <h2 className="font-display text-lg sm:text-xl font-bold text-ink mb-1">{game.name}</h2>
        <p className="text-ink/60 text-sm leading-relaxed flex-1 line-clamp-2 sm:line-clamp-none">{game.description}</p>
        {off ? (
          <p className="mt-2 text-xs text-ink/50">
            💤 Paused for now · <a href={requestUrl(game)} className="font-semibold text-accent hover:underline">Request it →</a>
          </p>
        ) : (
          <span className="hidden sm:inline-flex mt-4 items-center gap-1 text-accent font-semibold text-sm">
            Play <span className="transition-transform group-hover:translate-x-1">→</span>
          </span>
        )}
      </div>
    </Card>
  )
}

export default function GameList() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [dark, toggleTheme] = useTheme()

  const q = query.trim().toLowerCase()
  const filtered = games.filter(
    (g) =>
      (category === 'All' || g.category === category) &&
      (!q || `${g.name} ${g.description} ${g.category}`.toLowerCase().includes(q)),
  )
  const browsing = q || category !== 'All'
  const daily = filtered.filter((g) => g.daily)
  const others = filtered.filter((g) => !g.daily).sort((a, b) => !!a.unavailable - !!b.unavailable)

  return (
    <div className="min-h-screen bg-paper font-body">
      <header className="relative overflow-hidden border-b border-ink/10 bg-canvas">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -top-20 left-1/3 h-56 w-56 rounded-full bg-amber-300/25 blur-3xl" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <button
            onClick={toggleTheme}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="absolute top-4 right-4 sm:right-6 h-10 w-10 rounded-full border border-ink/10 bg-surface/70 text-lg shadow-sm hover:border-ink/30"
          >
            {dark ? '☀️' : '🌙'}
          </button>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-ink leading-none">
            🌍 Orb<span className="text-accent">IS</span>
          </h1>
          <p className="mt-3 text-ink/60 text-lg">Play the world. {games.length} small games, <span className="whitespace-nowrap">no sign-up.</span></p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:items-center">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games…"
              className="w-full sm:max-w-xs rounded-full border border-ink/15 bg-white/80 px-4 py-2.5 text-sm text-ink placeholder:text-ink/40 shadow-sm outline-none focus:border-accent"
            />
            <div className="flex gap-2 overflow-x-auto pb-1 -mb-1">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium border ${
                    category === c
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white/70 text-ink/70 border-ink/10 hover:border-ink/30'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {filtered.length === 0 && (
          <p className="text-center text-ink/50 py-16">No games match “{query}”.</p>
        )}

        {!browsing && daily.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-accent mb-4">📅 Daily puzzles · new every day</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {daily.map((g) => <GameCard key={g.id} game={g} large />)}
            </div>
          </section>
        )}

        {(browsing ? filtered : others).length > 0 && (
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-ink/40 mb-4">
              {browsing ? `${filtered.length} game${filtered.length === 1 ? '' : 's'}` : 'All the rest'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {(browsing ? filtered : others).map((g) => <GameCard key={g.id} game={g} />)}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-ink/10 px-6 py-8 text-center text-ink/40 text-sm">
        OrbIS · Play the world · by{' '}
        <a href="https://github.com/ismailsunni" className="hover:text-accent">ismailsunni</a>
        <Version className="mt-2 justify-center" />
      </footer>
    </div>
  )
}
