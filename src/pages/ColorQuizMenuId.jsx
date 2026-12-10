import AppHeader from '../components/AppHeader'
// Sub-menu for Indonesian color quiz: Warna→Nama or Nama→Warna, choose Infinite or 5-Round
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

export default function ColorQuizMenuId({ type }) {
  // type: 'swatch' | 'name'
  const isReverse = type === 'swatch'
  const base      = isReverse ? '/games/colorguesser/idswatchquiz' : '/games/colorguesser/idquiz'
  const title     = isReverse ? '🎨 Warna → Nama' : '🏷️ Nama → Warna'
  const desc      = isReverse
    ? 'Lihat warna, tebak namanya dalam bahasa Indonesia.'
    : 'Lihat nama warna Indonesia, pilih warna yang tepat.'

  return (
    <div className="min-h-screen bg-paper font-body flex flex-col">
      <AppHeader help={help} title={title} back={<a href="/games/colorguesser" className="back-link">← Back</a>} />

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 max-w-md mx-auto w-full gap-6">
        <div className="text-center">
          <div className="text-2xl mb-1">🇮🇩</div>
          <p className="text-ink/60 text-sm">{desc}</p>
        </div>

        {/* 5-Round */}
        <a
          href={`${base}/play`}
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">🏁</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                5 Pertanyaan
              </div>
              <div className="text-sm text-ink/60 mt-1">
                Kuis klasik — 5 ronde, nilai berdasarkan kecepatan dan ketepatan.
              </div>
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Main →</span>
          </div>
        </a>

        {/* Infinite */}
        <a
          href={`${base}/infinite`}
          className="w-full bg-white border border-ink/10 rounded-xl p-6 hover:border-accent hover:shadow-md transition-all group"
        >
          <div className="flex items-start gap-4">
            <div className="text-4xl">♾️</div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-lg font-semibold text-ink group-hover:text-accent transition-colors">
                Mode Tanpa Batas
              </div>
              <div className="text-sm text-ink/60 mt-1">
                Satu salah langsung tamat. Seberapa jauh kamu bisa bertahan?
              </div>
            </div>
            <span className="text-accent font-medium text-sm self-center group-hover:underline whitespace-nowrap">Main →</span>
          </div>
        </a>

        <a href="/games/colorguesser"
          className="w-full text-center border border-ink/20 text-ink/60 font-medium py-3 rounded-xl hover:border-accent hover:text-accent transition-colors text-sm">
          ← Kembali ke Color Guesser
        </a>
      </div>
    </div>
  )
}
