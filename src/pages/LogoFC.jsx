import { useMemo, useState } from 'react'
import ClubGame, { ShareButton } from '../components/ClubGame'
import NextDaily from '../components/NextDaily'
import { LEAGUES, MAX, MULT, PACKS, ROUNDS, clubs, emoji, inPack, logo, tint } from '../utils/clubs'
import { rng, shuffle } from '../utils/rng'

const NAME = 70, COST = 10, MIN = 10, STADIUM = 30
const ZOOM = [4, 2.5, 1.6, 1]

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/-/g, ' ')
// Searchable text: the name plus the logo site's id without its country, so "paris saint germain" finds PSG.
const searchText = (c) => norm(`${c.name} ${c.slug.replace(/^((saudi|south|new)-)?[a-z]+-/, '')}`)

// The part of the logo shown first: always the same for a club, and never too close to the edge.
function focus(c) {
  const rand = rng(`part-${c.slug}`)
  return `${35 + rand() * 30}% ${35 + rand() * 30}%`
}

// The club's stadium and three others from its league, skipping shared grounds (San Siro has two names).
function stadiumOptions(c) {
  const rand = rng(`options-${c.slug}`)
  const seen = new Set([String(c.at), c.stadium])
  const others = shuffle(clubs.filter((x) => x.league === c.league), rand).filter((x) => {
    if (seen.has(String(x.at)) || seen.has(x.stadium)) return false
    seen.add(String(x.at)).add(x.stadium)
    return true
  })
  return shuffle([c, ...others.slice(0, 3)], rand).map((x) => x.stadium)
}

function Round({ club, pack, onDone, onNext, nextLabel }) {
  const [zoom, setZoom] = useState(0)
  const [hint, setHint] = useState(false)
  const [wrong, setWrong] = useState([])
  const [q, setQ] = useState('')
  const [name, setName] = useState(null) // points for the name, once guessed or given up
  const [picked, setPicked] = useState(null)
  const list = useMemo(() => inPack(pack).map((c) => ({ ...c, text: searchText(c) })), [pack])
  const options = useMemo(() => stadiumOptions(club), [club])

  const worth = Math.max(MIN, NAME - COST * (zoom + hint + wrong.length))
  const needle = norm(q.trim())
  const found = needle.length < 2 ? [] : list.filter((c) => c.text.includes(needle) && !wrong.includes(c.name)).slice(0, 5)
  const onlyLeague = PACKS[pack].leagues.length === 1

  function guess(c) {
    setQ('')
    if (c.slug === club.slug) setName(worth)
    else setWrong([...wrong, c.name])
  }
  function choose(s) {
    setPicked(s)
    const stadium = s === club.stadium
    onDone({ name, stadium, score: name + (stadium ? STADIUM : 0) })
  }

  const btn2 = 'rounded-lg border border-ink/20 px-3 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-40'
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
      <div className="h-52 w-52 overflow-hidden rounded-2xl border border-ink/10 bg-[#fff] p-3 shadow-md sm:h-64 sm:w-64">
        <div className="h-full w-full overflow-hidden">
          <img src={logo(club)} alt="Club logo" draggable={false} className="h-full w-full object-contain transition-transform duration-500"
            style={{ transform: `scale(${name == null ? ZOOM[zoom] : 1})`, transformOrigin: focus(club) }} />
        </div>
      </div>

      {name == null ? (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            <button onClick={() => setZoom(zoom + 1)} disabled={zoom === ZOOM.length - 1} className={btn2}>🔍 Zoom out <span className="text-ink/50">−{COST}</span></button>
            {!onlyLeague && <button onClick={() => setHint(true)} disabled={hint} className={btn2}>{hint ? LEAGUES[club.league] : <>💡 League <span className="text-ink/50">−{COST}</span></>}</button>}
            <button onClick={() => setName(0)} className={btn2}>⏭ Skip</button>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (found.length) guess(found[0]) }} className="w-full">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Which club is this?" aria-label="Club name" autoComplete="off" autoCorrect="off" spellCheck={false}
              className="w-full rounded-lg border border-ink/15 bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-accent" />
            {found.length > 0 && (
              <ul className="mt-1 overflow-hidden rounded-lg border border-ink/10 bg-surface shadow-lg">
                {found.map((c, i) => (
                  <li key={c.slug}><button type="button" onClick={() => guess(c)} className={`w-full px-3 py-2.5 text-left text-ink hover:bg-canvas ${i ? '' : 'bg-canvas'}`}>{c.name}</button></li>
                ))}
              </ul>
            )}
          </form>
          <p className="text-sm text-ink/50">Worth <b className="text-ink">{worth}</b> points</p>
          {wrong.length > 0 && <p className="text-center text-sm text-red-500">✗ {wrong.join(' · ')}</p>}
        </>
      ) : (
        <>
          <div className="text-center">
            <p className="font-display text-2xl font-bold text-ink">{club.name}</p>
            <p className="text-sm text-ink/60">{LEAGUES[club.league]} · {name ? <b className="text-green-600">✓ +{name}</b> : 'skipped'}</p>
          </div>
          <p className="font-semibold text-ink">🏟️ Where do they play? <span className="text-sm font-normal text-ink/50">+{STADIUM}</span></p>
          <div className="grid w-full gap-2">
            {options.map((s) => (
              <button key={s} onClick={() => choose(s)} disabled={picked != null}
                className={`rounded-lg border px-3 py-2.5 font-semibold ${picked == null ? 'border-ink/15 bg-surface text-ink hover:border-accent' : s === club.stadium ? 'border-green-500 bg-green-500 text-white' : s === picked ? 'border-red-500 bg-red-500 text-white' : 'border-ink/10 text-ink/40'}`}>{s}</button>
            ))}
          </div>
          {picked != null && <button onClick={onNext} autoFocus className="rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:opacity-90">{nextLabel}</button>}
        </>
      )}
    </div>
  )
}

function Game({ pack, answers, initial = [], onChange, onRestart, label }) {
  const [rounds, setRounds] = useState(initial)
  const [cur, setCur] = useState(initial.length)
  const done = cur >= ROUNDS
  const total = rounds.reduce((s, r, i) => s + r.score * MULT[i], 0)

  function finish(r) {
    const next = [...rounds, r]
    setRounds(next)
    onChange?.(next)
  }

  const shareText = `🛡️ Logo FC ${PACKS[pack].name}\n${label}\n${rounds.map((r) => r.score + emoji(r.score)).join(' ')}\nTotal ${total}/${MAX}\n${location.origin}/games/logofc`

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold text-ink">{done ? '🏁 Results' : <>Round {cur + 1}/{ROUNDS}{MULT[cur] > 1 && <span className="text-accent"> ×{MULT[cur]}</span>}</>}</p>
        <div className="flex gap-1">
          {MULT.map((_, i) => (
            <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold ${rounds[i] ? `${tint(rounds[i].score)} text-white` : 'border border-ink/15 text-ink/30'}`}>
              {rounds[i]?.score ?? i + 1}
            </span>
          ))}
        </div>
      </div>
      {done ? (
        <div className="mx-auto flex max-w-md flex-col items-center gap-4">
          <p className="font-display text-3xl font-bold text-ink">{total}<span className="text-xl text-ink/40">/{MAX}</span></p>
          {!onRestart && <NextDaily lang="en" />}
          <div className="flex gap-2">
            <ShareButton text={shareText} className="rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:opacity-90" />
            {onRestart && <button onClick={onRestart} className="rounded-lg border border-ink/20 px-5 py-2.5 font-semibold text-ink hover:border-accent">Play again</button>}
          </div>
          <ul className="w-full space-y-2 text-sm text-ink/70">
            {answers.map((c, i) => (
              <li key={c.slug} className="flex items-center gap-3">
                <img src={logo(c)} alt="" className="h-10 w-10 shrink-0 rounded-md bg-[#fff] object-contain p-0.5" />
                <span className="min-w-0 flex-1"><b className="block truncate text-ink">{rounds[i].name ? '✓' : '✗'} {c.name}</b><span className="block truncate">{rounds[i].stadium ? '✓' : '✗'} {c.stadium}</span></span>
                <b className="shrink-0 text-ink">{rounds[i].score}{MULT[i] > 1 && ` ×${MULT[i]}`} {emoji(rounds[i].score)}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : <Round key={cur} club={answers[cur]} pack={pack} onDone={finish} onNext={() => setCur(cur + 1)} nextLabel={cur + 1 < ROUNDS ? 'Next →' : 'See results'} />}
    </>
  )
}

const help = (
  <>
    <p>Name the football club from its logo, then pick its stadium. {ROUNDS} clubs a day in every pack, no time limit.</p>
    <ul>
      <li>The logo starts zoomed in. Type the club’s name and choose it from the list.</li>
      <li>The name is worth {NAME} points. Each 🔍 zoom out, 💡 league hint or wrong guess costs {COST}, down to {MIN}.</li>
      <li>⏭ Skip shows the club for 0 points. You can still score on the stadium.</li>
      <li>The right stadium, out of four from the same league, is worth {STADIUM} points.</li>
      <li>Rounds go from famous clubs to less known ones, and later rounds count more: ×1 ×1 ×2 ×3 ×3, {MAX} in total.</li>
    </ul>
    <p className="text-ink/50">A fan project, not affiliated with any club or league. Logos belong to their clubs.</p>
  </>
)

export default function LogoFC() {
  return <ClubGame id="logofc" seed="logo" title="🛡️ Logo FC" help={help} Game={Game} />
}
