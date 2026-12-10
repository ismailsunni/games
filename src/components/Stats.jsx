import { useState } from 'react'
import Sheet from './Sheet'
import { loadStats, streak } from '../utils/stats'

const shade = (r) => (r >= 0.8 ? 'bg-green-500' : r >= 0.5 ? 'bg-yellow-400' : r >= 0.2 ? 'bg-orange-500' : 'bg-red-500')
const round1 = (x) => Math.round(x * 10) / 10

// `max`: best possible score (higher is better, draws bars). `low`: fewer is better. `canFail`: show win rate.
function Block({ title, xs, max, low, canFail, extra = [] }) {
  const ok = xs.filter((x) => x != null)
  const cells = [
    ['Dimainkan', xs.length],
    ...(canFail ? [['Menang %', xs.length ? Math.round((100 * ok.length) / xs.length) : 0]] : []),
    ['Rata-rata', ok.length ? round1(ok.reduce((a, b) => a + b, 0) / ok.length) : '–'],
    ['Terbaik', ok.length ? (low ? Math.min(...ok) : Math.max(...ok)) : '–'],
    ...extra,
  ]
  const last = xs.slice(-14)
  return (
    <section>
      <h3>{title}</h3>
      <div className="mt-1 grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${cells.length}, 1fr)` }}>
        {cells.map(([k, v]) => (
          <div key={k} className="rounded-lg bg-surface py-2">
            <p className="font-display text-lg font-bold text-ink tabular-nums">{v}</p>
            <p className="text-xs text-ink/50">{k}</p>
          </div>
        ))}
      </div>
      {max && last.length > 0 && (
        <>
          <div className="mt-2 flex h-16 items-end gap-1">
            {last.map((x, i) => <div key={i} title={x ?? '✗'} className={`flex-1 max-w-6 rounded-t ${shade((x ?? 0) / max)}`} style={{ height: `${Math.max(4, ((x ?? 0) / max) * 100)}%` }} />)}
          </div>
          <p className="text-xs text-ink/40">{last.length === 1 ? 'Permainan terakhir' : `${last.length} permainan terakhir`}</p>
        </>
      )}
    </section>
  )
}

// 📊 header button (Indonesian: only the Indonesian games use it) with daily and practice stats for game `id`. `note` explains the score.
export default function StatsButton({ id, note, ...opts }) {
  const [stats, setStats] = useState(null)
  const days = stats && Object.keys(stats.daily).sort()
  return (
    <>
      <button onClick={() => setStats(loadStats(id))} title="Statistik" aria-label="Statistik"
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 text-ink/70 hover:border-accent">📊</button>
      {stats && (
        <Sheet title="📊 Statistik" done="Tutup" onClose={() => setStats(null)}>
          <Block title="📅 Harian" xs={days.map((d) => stats.daily[d])} extra={[['Beruntun', streak(stats.daily)]]} {...opts} />
          <Block title="🎯 Latihan" xs={stats.practice} {...opts} />
          <p className="text-xs text-ink/50">{note} Tersimpan di browser ini saja.</p>
        </Sheet>
      )}
    </>
  )
}
