import 'ol/ol.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import LineString from 'ol/geom/LineString'
import { Attribution } from 'ol/control'
import { boundingExtent, buffer, getWidth } from 'ol/extent'
import { fromLonLat, toLonLat } from 'ol/proj'
import { getDistance } from 'ol/sphere'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import data from '../data/clubs.json'
import AppHeader from '../components/AppHeader'
import Countdown from '../components/Countdown'
import NextDaily from '../components/NextDaily'
import { rng, shuffle } from '../utils/rng'

const MULT = [1, 1, 2, 3, 3] // harder rounds count more
const ROUNDS = MULT.length
const MAX = 100 * MULT.reduce((a, b) => a + b)
const TIME = 30

const LEAGUES = {
  eng: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League', esp: '🇪🇸 La Liga', ita: '🇮🇹 Serie A', ger: '🇩🇪 Bundesliga', fra: '🇫🇷 Ligue 1',
  por: '🇵🇹 Primeira Liga', ned: '🇳🇱 Eredivisie', tur: '🇹🇷 Süper Lig', bel: '🇧🇪 Pro League', sco: '🏴󠁧󠁢󠁳󠁣󠁴󠁿 Premiership',
  gre: '🇬🇷 Super League', sui: '🇨🇭 Super League', aut: '🇦🇹 Bundesliga', den: '🇩🇰 Superliga',
  idn: '🇮🇩 Super League', idn2: '🇮🇩 Championship', jpn: '🇯🇵 J1 League', kor: '🇰🇷 K League 1', ksa: '🇸🇦 Pro League',
  tha: '🇹🇭 Thai League 1', ind: '🇮🇳 Super League', aus: '🇦🇺 A-League', usa: '🇺🇸 MLS', mex: '🇲🇽 Liga MX',
  bra: '🇧🇷 Série A', arg: '🇦🇷 Primera División', egy: '🇪🇬 Premier League', rsa: '🇿🇦 Premiership', mar: '🇲🇦 Botola',
}
const BIG5 = ['eng', 'esp', 'ita', 'ger', 'fra']
// km: distance at which a guess drops to 37 points, so small areas need more precision.
const PACKS = {
  world: { name: '🌍 World', km: 1500, leagues: Object.keys(LEAGUES).filter((l) => l !== 'idn2') },
  europe: { name: '🇪🇺 Europe', km: 500, leagues: [...BIG5, 'por', 'ned', 'tur', 'bel', 'sco', 'gre', 'sui', 'aut', 'den'] },
  big5: { name: '⭐ Big 5 leagues', km: 400, leagues: BIG5 },
  indonesia: { name: '🇮🇩 Indonesia', km: 400, leagues: ['idn', 'idn2'] },
  asia: { name: '🌏 Asia & Australia', km: 1200, leagues: ['idn', 'jpn', 'kor', 'ksa', 'tha', 'ind', 'aus'] },
  americas: { name: '🌎 Americas', km: 1200, leagues: ['usa', 'mex', 'bra', 'arg'] },
  ...Object.fromEntries(BIG5.map((l) => [l, { name: LEAGUES[l], km: 150, leagues: [l] }])),
}

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

// Most popular clubs first (scripts/build-clubs.py).
const clubs = data.map(([slug, name, stadium, league, lat, lng]) => ({ slug, name, stadium, league, at: [lng, lat] }))
const inPack = (pack) => clubs.filter((c) => PACKS[pack].leagues.includes(c.league))
const logo = (c) => `${import.meta.env.BASE_URL}clubs/${c.slug}.webp`

// Round N draws from the Nth fifth of the pack, famous → obscure. Dailies walk through each fifth in a fixed
// shuffled order, so a club only returns once its whole fifth has been played.
function pick(pack, day) {
  const list = inPack(pack)
  return MULT.map((_, k) => {
    const tier = list.slice(Math.floor((k * list.length) / ROUNDS), Math.floor(((k + 1) * list.length) / ROUNDS))
    return day == null ? tier[Math.floor(Math.random() * tier.length)] : shuffle(tier, rng(`stadium-${pack}-${k}`))[day % tier.length]
  })
}

const scoreOf = (km, pack, hint) => Math.round(100 * Math.exp(-km / PACKS[pack].km) * (hint ? 0.5 : 1))
const emoji = (s) => (s ? [...'🥶🫠🙈😅🤔👍😎🎉🤩🔥🎯'][Math.floor(s / 10)] : '💀') // per 10 points
const mark = (r) => emoji(r.score) + (r.hint ? '💡' : '')
const tint = (s) => (s >= 80 ? 'bg-green-500' : s >= 50 ? 'bg-yellow-400' : s >= 20 ? 'bg-orange-500' : 'bg-red-500')
const dist = (r) => (r.km == null ? 'time’s up' : `${r.km} km`)

const pinStyle = (color, label) => new Style({
  image: new CircleStyle({ radius: 7, fill: new Fill({ color }), stroke: new Stroke({ color: '#fff', width: 2 }) }),
  text: label && new Text({ text: label, offsetY: -16, font: 'bold 12px Inter, sans-serif', fill: new Fill({ color: '#111' }), stroke: new Stroke({ color: '#fff', width: 3 }) }),
})
const lineStyle = new Style({ stroke: new Stroke({ color: '#fff', width: 2, lineDash: [6, 6] }) })

const SAT = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg'

function useMap(ref, extent, onTap) {
  const [api, setApi] = useState(null)
  const tapRef = useRef(onTap)
  useEffect(() => { tapRef.current = onTap })
  useEffect(() => {
    // Satellite only, no labels or borders to give the answer away.
    const base = new TileLayer({
      source: new XYZ({
        url: SAT,
        maxZoom: 13,
        attributions: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2023)',
      }),
    })
    const source = new VectorSource()
    const view = new View({ extent, constrainOnlyCenter: true, maxZoom: 12 })
    const map = new Map({
      target: ref.current,
      layers: [base, new VectorLayer({ source })],
      controls: [new Attribution({ collapsible: true, collapsed: true })],
      view,
    })
    view.fit(extent)
    map.on('click', (e) => tapRef.current(toLonLat(e.coordinate)))
    setApi({ map, source, view })
    return () => map.setTarget(null)
  }, [ref, extent])
  return api
}

// The stadium from above.
function Aerial({ at }) {
  const ref = useRef(null)
  useEffect(() => {
    const map = new Map({
      target: ref.current, controls: [], interactions: [],
      layers: [new TileLayer({ source: new XYZ({ url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maxZoom: 17 }) })],
      view: new View({ center: fromLonLat(at), zoom: 15.5 }),
    })
    return () => map.setTarget(null)
  }, [at])
  return (
    <div className="absolute left-2 top-2 h-32 w-32 overflow-hidden rounded-lg border-2 border-white shadow-md sm:h-44 sm:w-44">
      <div ref={ref} className="h-full w-full" />
      <span className="absolute bottom-0 right-0 bg-black/50 px-1 text-[9px] text-white">© Esri</span>
    </div>
  )
}

function Game({ pack, answers, initial = [], onChange, onRestart, label }) {
  const mapRef = useRef(null)
  const [rounds, setRounds] = useState(initial)
  const [cur, setCur] = useState(initial.length)
  const [pin, setPin] = useState(null)
  const [hint, setHint] = useState(false)
  const [copied, setCopied] = useState(false)
  const done = cur >= ROUNDS
  const revealed = rounds.length > cur
  const playing = !revealed && !done
  const total = rounds.reduce((s, r, i) => s + r.score * MULT[i], 0)
  const extent = useMemo(() => {
    const e = boundingExtent(inPack(pack).map((c) => fromLonLat(c.at)))
    return buffer(e, getWidth(e) * 0.1)
  }, [pack])
  const map = useMap(mapRef, extent, (p) => playing && setPin(p))

  useEffect(() => {
    if (!map) return
    const { source, view } = map
    source.clear()
    const add = (geom, style) => { const f = new Feature(geom); f.setStyle(style); source.addFeature(f) }
    if (playing) {
      if (pin) add(new Point(fromLonLat(pin)), pinStyle('#3b82f6'))
      return
    }
    const pts = []
    answers.forEach((c, i) => {
      if (!done && i !== cur) return
      const at = fromLonLat(c.at)
      pts.push(at)
      if (rounds[i].guess) {
        const g = fromLonLat(rounds[i].guess)
        pts.push(g)
        add(new LineString([g, at]), lineStyle)
        add(new Point(g), pinStyle('#3b82f6'))
      }
      add(new Point(at), pinStyle('#ef4444', c.name))
    })
    view.fit(boundingExtent(pts), { padding: [60, 60, done ? 260 : 150, 60], maxZoom: 10, duration: 500 })
  }, [map, answers, rounds, cur, pin, playing, done])

  function confirm() {
    const km = pin && getDistance(pin, answers[cur].at) / 1000
    const round = pin ? { guess: pin, km: km < 10 ? Math.round(km * 10) / 10 : Math.round(km), hint, score: scoreOf(km, pack, hint) } : { score: 0, hint }
    const next = [...rounds, round]
    setRounds(next)
    setPin(null)
    onChange?.(next)
  }
  function nextRound() {
    setCur(cur + 1)
    setHint(false)
    if (cur + 1 < ROUNDS) map?.view.fit(extent, { duration: 500 })
  }

  async function share() {
    const text = `🏟️ Map FC ${PACKS[pack].name}\n${label}\n${rounds.map((r) => r.score + mark(r)).join(' ')}\nTotal ${total}/${MAX}\n${location.origin}/games/mapfc`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  const c = answers[Math.min(cur, ROUNDS - 1)]
  const r = rounds[cur]
  const btn = 'bg-accent text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-40'
  const btn2 = 'border border-ink/20 bg-surface px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent'

  return (
    <>
      <div className="mb-2 flex h-16 items-center justify-between gap-3">
        {done ? <p className="font-display text-xl font-bold text-ink">🏁 Results</p> : (
          <div className="flex min-w-0 items-center gap-3">
            <img key={c.slug} src={logo(c)} alt="Club logo" className="h-16 w-16 shrink-0 rounded-lg bg-[#fff] object-contain p-1 shadow-sm" />
            <div className="min-w-0">
              <p className="text-xs text-ink/50">Round {cur + 1}/{ROUNDS}{MULT[cur] > 1 && <b className="text-accent"> ×{MULT[cur]}</b>}</p>
              {revealed || hint
                ? <p className="truncate font-display text-lg font-bold text-ink sm:text-2xl">{c.name}</p>
                : <button onClick={() => setHint(true)} className="rounded-lg border border-ink/20 px-2 py-1 text-sm font-semibold text-ink hover:border-accent">💡 Name <span className="text-ink/50">−50%</span></button>}
            </div>
          </div>
        )}
        <div className="flex shrink-0 gap-1">
          {MULT.map((_, i) => (
            <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold sm:h-8 sm:w-8 ${rounds[i] ? `${tint(rounds[i].score)} text-white` : 'border border-ink/15 text-ink/30'}`}>
              {rounds[i]?.score ?? i + 1}
            </span>
          ))}
        </div>
      </div>

      <div className="relative select-none">
        <div ref={mapRef} className={`h-[calc(100dvh-14rem)] min-h-[320px] overflow-hidden rounded-xl border border-ink/10 bg-canvas sm:h-[60vh] ${playing ? 'cursor-crosshair' : ''}`} />
        {playing && <Countdown key={cur} secs={TIME} onEnd={confirm} className="absolute right-2 top-2 shadow-md" />}
        {revealed && <Aerial at={c.at} />}
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface/90 px-3 py-2 shadow-md backdrop-blur">
          {done ? (
            <>
              <ul className="max-h-36 basis-full space-y-1 overflow-y-auto text-sm text-ink/70">
                {answers.map((x, i) => (
                  <li key={x.slug} className="flex items-center gap-2">
                    <img src={logo(x)} alt="" className="h-6 w-6 shrink-0 object-contain" />
                    <span className="min-w-0 flex-1 truncate"><b className="text-ink">{x.name}</b> · {x.stadium}</span>
                    <span className="shrink-0">{dist(rounds[i])} · <b className="text-ink">{rounds[i].score}{MULT[i] > 1 && ` ×${MULT[i]}`}</b> {mark(rounds[i])}</span>
                  </li>
                ))}
              </ul>
              {!onRestart && <div className="basis-full"><NextDaily lang="en" /></div>}
              <p className="font-display text-lg font-bold text-ink">Total {total}<span className="text-sm text-ink/40">/{MAX}</span></p>
              <div className="flex gap-2">
                <button onClick={share} className={btn}>{copied ? '✅ Copied!' : '📤 Share'}</button>
                {onRestart && <button onClick={onRestart} className={btn2}>Play again</button>}
              </div>
            </>
          ) : revealed ? (
            <>
              <p className="basis-full text-sm text-ink/70">🏟️ <b className="text-ink">{c.stadium}</b> · {LEAGUES[c.league]}</p>
              <p className="text-ink">{mark(r)} <b>{r.km == null ? '⏰ Time’s up' : `${r.km} km away`}</b> · <b>+{r.score}{MULT[cur] > 1 && ` ×${MULT[cur]} = ${r.score * MULT[cur]}`}</b></p>
              <button onClick={nextRound} className={btn}>{cur + 1 < ROUNDS ? 'Next →' : 'See results'}</button>
            </>
          ) : (
            <>
              <p className="text-sm text-ink/60">{pin ? 'Tap again to move the pin.' : 'Where is this club’s stadium?'}</p>
              <button onClick={confirm} disabled={!pin} className={btn}>Confirm</button>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function Daily({ pack }) {
  const [date] = useState(today)
  const key = `mapfc-${pack}-${date}`
  const answers = useMemo(() => pick(pack, Date.parse(date) / 864e5), [pack, date])
  return <Game pack={pack} answers={answers} initial={load(key) || []} onChange={(r) => save(key, r)} label={new Date(`${date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />
}

function Practice({ pack }) {
  const [game, setGame] = useState(() => ({ n: 0, answers: pick(pack) }))
  return <Game key={game.n} pack={pack} answers={game.answers} onRestart={() => setGame({ n: game.n + 1, answers: pick(pack) })} label="(practice)" />
}

const help = (
  <>
    <p>You see a football club’s logo. Tap where its stadium is on the map. {ROUNDS} clubs a day in every pack, {TIME} seconds each.</p>
    <ul>
      <li>Tap to place the pin, tap again to move it, then Confirm. When time runs out, your pin counts.</li>
      <li>Up to 100 points per club: the closer, the more. Packs covering a small area need more precision.</li>
      <li>💡 shows the club’s name, but halves the points for that round.</li>
      <li>Rounds go from famous clubs to less known ones, and later rounds count more: ×1 ×1 ×2 ×3 ×3, {MAX} in total.</li>
      <li>After each guess you see the real stadium from above.</li>
    </ul>
    <p className="text-ink/50">A fan project, not affiliated with any club or league. Logos belong to their clubs.</p>
  </>
)

export default function MapFC() {
  const [mode, setMode] = useState('daily')
  const [pack, setPack] = useState(() => (PACKS[load('mapfc-pack')] ? load('mapfc-pack') : 'world'))
  const Mode = mode === 'daily' ? Daily : Practice
  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} title="🏟️ Map FC" />
      <main className="mx-auto max-w-5xl px-4 pt-3">
        <div className="mb-3 flex justify-between gap-2 text-sm">
          <select value={pack} onChange={(e) => { setPack(e.target.value); save('mapfc-pack', e.target.value) }} aria-label="Club pack"
            className="min-w-0 rounded-lg border border-ink/10 bg-surface px-2 py-1.5 font-semibold text-ink">
            {Object.entries(PACKS).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}
          </select>
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-ink/10">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        <Mode key={`${mode}-${pack}`} pack={pack} />
        <p className="py-3 pb-6 text-center text-xs text-ink/40">
          Logos: <a href="https://football-logos.cc" target="_blank" rel="noreferrer" className="underline hover:text-accent">football-logos.cc</a> · Stadiums: <a href="https://www.wikidata.org" className="underline hover:text-accent">Wikidata</a> · Map: <a href="https://s2maps.eu" target="_blank" rel="noreferrer" className="underline hover:text-accent">Sentinel-2 cloudless</a> by EOX
        </p>
      </main>
    </div>
  )
}
