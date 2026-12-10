import { colors } from '../data/colors'
import AppHeader from '../components/AppHeader'

function loadRGBStats() {
  try {
    const s = localStorage.getItem('colorguesser_rgb_stats')
    return s ? { gamesPlayed: 0, bestTotal: null, ...JSON.parse(s) } : { gamesPlayed: 0, bestTotal: null }
  } catch { return { gamesPlayed: 0, bestTotal: null } }
}

const help = (
  <>
    <ul>
      <li><b>RGB Guesser</b>: see a color, set its red, green and blue values. The closer, the more points.</li>
      <li><b>Name → Swatch</b>: pick the swatch that matches the color name.</li>
      <li><b>Swatch → Name</b>: pick the name that matches the swatch.</li>
      <li>♾️ Infinite: keep going until your first mistake, with a shorter timer.</li>
    </ul>
    <p>Available with English and Indonesian color names.</p>
  </>
)

export default function ColorGuesser() {
  const rgbStats = loadRGBStats()

  return (
    <div className="min-h-screen bg-paper font-body flex flex-col">
      <AppHeader help={help} title="🎨 Color Guesser" />

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 max-w-md mx-auto w-full gap-6">
        <p className="text-ink/60 text-sm text-center">
          Test your color sense — {colors.length} named colors
        </p>

        {/* RGB Guesser */}
        <a href="/games/colorguesser/rgb"
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">🌈</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                RGB Guesser
              </div>
              <div className="text-sm text-ink/60 mt-1">
                See a color swatch, guess the R G B values.
              </div>
              {rgbStats.gamesPlayed > 0
                ? <div className="text-xs text-ink/40 mt-2">{rgbStats.gamesPlayed} games · best {rgbStats.bestTotal} dist</div>
                : <div className="text-xs text-ink/30 mt-2">Not played yet</div>}
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Play →</span>
          </div>
        </a>

        {/* Swatch → Name */}
        <a href="/games/colorguesser/swatchquiz"
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">🎨</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                Swatch → Name
              </div>
              <div className="text-sm text-ink/60 mt-1">
                See a color swatch, pick the correct name.
              </div>
              <div className="text-xs text-ink/30 mt-2">5 rounds · Infinite mode inside</div>
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Play →</span>
          </div>
        </a>

        {/* Name → Swatch */}
        <a href="/games/colorguesser/namequiz"
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">🏷️</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                Name → Swatch
              </div>
              <div className="text-sm text-ink/60 mt-1">
                See a color name, pick the correct swatch.
              </div>
              <div className="text-xs text-ink/30 mt-2">5 rounds · Infinite mode inside</div>
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Play →</span>
          </div>
        </a>

        {/* Indonesian Color Names */}
        <a href="/games/colorguesser/idquiz"
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">🇮🇩</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                Nama Warna Indonesia
              </div>
              <div className="text-sm text-ink/60 mt-1">
                Tebak nama warna khas Indonesia — dari hijau lumut hingga merah saga.
              </div>
              <div className="text-xs text-ink/30 mt-2">5 ronde · Mode tanpa batas tersedia</div>
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Main →</span>
          </div>
        </a>
      </div>
    </div>
  )
}
