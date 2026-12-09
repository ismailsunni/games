import AppHeader from '../components/AppHeader'
import { requestUrl } from '../data/games'

export default function Unavailable({ game }) {
  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader title={`${game.emoji} ${game.name}`} />
      <main className="max-w-md mx-auto px-6 py-16 text-center flex flex-col items-center gap-4">
        <span className="text-6xl">💤</span>
        <h2 className="font-display text-2xl font-bold text-ink">Available on request</h2>
        <p className="text-ink/60">{game.unavailable}</p>
        <a href={requestUrl(game)} className="bg-accent text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90">Request it on GitHub</a>
      </main>
    </div>
  )
}
