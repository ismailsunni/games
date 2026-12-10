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
import MultiPolygon from 'ol/geom/MultiPolygon'
import { Attribution } from 'ol/control'
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj'
import { createEmpty, extend, getCenter, isEmpty } from 'ol/extent'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import places from '../data/wilayah.json'
import Countdown from '../components/Countdown'
import AppHeader from '../components/AppHeader'
import Sheet from '../components/Sheet'

const ROUNDS = 5
const TIME = 30
const HOLD_MS = 600
const INDONESIA = transformExtent([94, -11.5, 141.5, 6.5], 'EPSG:4326', 'EPSG:3857')

const today = () => new Date().toLocaleDateString('en-CA')
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }

function pick(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const out = new Set()
  while (out.size < ROUNDS) out.add(Math.floor(rand() * places.length))
  return [...out].map((i) => ({ i, name: places[i][0], province: places[i][1] }))
}

// Kab/kota boundaries (scripts/build-wilayah-shapes.py), lazy-loaded: [place][polygon][ring][[lng, lat]]
const decode = (r) => {
  const out = []
  for (let i = 0, x = 0, y = 0; i < r.length; i += 2) out.push([(x += r[i]) / 1000, (y += r[i + 1]) / 1000])
  return out
}
let shapesP
const loadShapes = () => (shapesP ??= import('../data/wilayah-shapes.json').then((m) => m.default.map((mp) => mp.map((p) => p.map(decode)))))

function distKm([lng1, lat1], [lng2, lat2]) {
  const r = (d) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

// Distance from p to the area: 0 if inside (even-odd over all rings), else to the nearest boundary point `at`.
function locate(p, mp) {
  const k = Math.cos((p[1] * Math.PI) / 180)
  let inside = false, best = Infinity, at
  for (const r of mp.flat()) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, ay] = r[j], [bx, by] = r[i]
      if ((by > p[1]) !== (ay > p[1]) && p[0] < ((ax - bx) * (p[1] - by)) / (ay - by) + bx) inside = !inside
      const dx = (bx - ax) * k, dy = by - ay
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * k * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)))
      const q = [ax + t * (bx - ax), ay + t * dy]
      const d = ((q[0] - p[0]) * k) ** 2 + (q[1] - p[1]) ** 2
      if (d < best) { best = d; at = q }
    }
  }
  return inside ? { km: 0 } : { km: distKm(p, at), at }
}

// A guess inside the right province counts as half the distance.
const scoreOf = (km, sameProv) => Math.round(100 * Math.exp(-km / (sameProv ? 300 : 150)))
const emoji = (s) => (s >= 80 ? '🟩' : s >= 50 ? '🟨' : s >= 20 ? '🟧' : '🟥')
const tint = (s) => (s >= 80 ? 'bg-green-500' : s >= 50 ? 'bg-yellow-400' : s >= 20 ? 'bg-orange-500' : 'bg-red-500')

// A bit of trivia from Indonesian Wikipedia, skipping the "X adalah kabupaten di provinsi Y" opener when there's more.
const wikiTitle = (name) => name.replace(/^Kab\. /, 'Kabupaten ')
function useFact(name) {
  const [fact, setFact] = useState({})
  useEffect(() => {
    if (!name) return
    fetch(`https://id.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle(name))}`)
      .then((r) => r.json())
      .then(({ extract = '' }) => {
        const s = extract.split(/(?<=[.!?])\s+(?=[A-Z])/)
        setFact({ name, text: (s.length > 1 ? s.slice(1, 3) : s).join(' ') })
      })
      .catch(() => {})
  }, [name])
  return name && fact.name === name ? fact.text : null
}

const pinStyle = (color, label) => new Style({
  image: new CircleStyle({ radius: 7, fill: new Fill({ color }), stroke: new Stroke({ color: '#fff', width: 2 }) }),
  text: label && new Text({ text: label, offsetY: -16, font: 'bold 12px Inter, sans-serif', fill: new Fill({ color: '#111' }), stroke: new Stroke({ color: '#fff', width: 3 }) }),
})
const areaStyle = new Style({ fill: new Fill({ color: 'rgba(239, 68, 68, 0.25)' }), stroke: new Stroke({ color: '#ef4444', width: 2 }) })
const labelStyle = (label) => new Style({
  text: new Text({ text: label, overflow: true, font: 'bold 12px Inter, sans-serif', fill: new Fill({ color: '#111' }), stroke: new Stroke({ color: '#fff', width: 3 }) }),
})
// One label per area, on its largest island (a MultiPolygon's own text would repeat on every part).
const labelAt = (mp) => mp.getPolygons().reduce((a, b) => (b.getArea() > a.getArea() ? b : a)).getInteriorPoint().getCoordinates().slice(0, 2)
const lineStyle = new Style({ stroke: new Stroke({ color: '#fff', width: 2, lineDash: [6, 6] }) })

const SAT = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg'

function useMap(ref, onTap) {
  const [api, setApi] = useState(null)
  const tapRef = useRef(onTap)
  useEffect(() => { tapRef.current = onTap })

  useEffect(() => {
    // Satellite only — no labels or borders to give the answer away.
    const base = new TileLayer({
      source: new XYZ({
        url: SAT,
        maxZoom: 13,
        attributions: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2023)',
      }),
    })
    const source = new VectorSource({ attributions: 'Boundaries: <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY 3.0 IGO)' })
    const view = new View({ extent: INDONESIA, constrainOnlyCenter: true, maxZoom: 12 })
    const map = new Map({
      target: ref.current,
      layers: [base, new VectorLayer({ source })],
      controls: [new Attribution({ collapsible: true, collapsed: true })],
      view,
    })
    view.fit(INDONESIA)
    map.on('click', (e) => tapRef.current(toLonLat(e.coordinate)))
    setApi({ map, source, view })
    return () => map.setTarget(null)
  }, [ref])

  return api
}

function Game({ answers, initial = [], onChange, onFinish, onRestart, label }) {
  const mapRef = useRef(null)
  const [rounds, setRounds] = useState(initial)
  const [cur, setCur] = useState(Math.min(initial.length, ROUNDS))
  const [pin, setPin] = useState(null)
  const [copied, setCopied] = useState(false)
  const [shapes, setShapes] = useState(null)
  useEffect(() => { loadShapes().then(setShapes) }, [])
  const done = cur >= ROUNDS
  const revealed = rounds.length > cur
  const total = rounds.reduce((s, r) => s + r.score, 0)
  const playing = !revealed && !done && !!shapes
  const map = useMap(mapRef, (p) => playing && setPin(p))
  const hold = useRef(null)
  const [ring, setRing] = useState(null)

  useEffect(() => {
    if (!map) return
    const { source, view } = map
    source.clear()
    const shown = done ? answers.map((a, i) => [a, rounds[i]]) : [[answers[cur], revealed ? rounds[cur] : null]]
    const ext = createEmpty()
    for (const [a, r] of shown) {
      if (!r || !shapes) continue
      const area = new Feature(new MultiPolygon(shapes[a.i]).transform('EPSG:4326', 'EPSG:3857')); area.setStyle(areaStyle)
      const name = new Feature(new Point(labelAt(area.getGeometry()))); name.setStyle(labelStyle(a.name))
      source.addFeatures([area, name])
      extend(ext, area.getGeometry().getExtent())
      if (!r.guess) continue
      const g = fromLonLat(r.guess)
      const gp = new Feature(new Point(g)); gp.setStyle(pinStyle('#3b82f6'))
      source.addFeature(gp)
      if (r.at) {
        const line = new Feature(new LineString([g, fromLonLat(r.at)])); line.setStyle(lineStyle)
        source.addFeature(line)
      }
      extend(ext, gp.getGeometry().getExtent())
    }
    if (!revealed && !done && pin) {
      const p = new Feature(new Point(fromLonLat(pin))); p.setStyle(pinStyle('#3b82f6'))
      source.addFeature(p)
    }
    if (!isEmpty(ext)) view.fit(ext, { padding: [60, 40, done ? 200 : 140, 40], maxZoom: 8, duration: 500 })
  }, [map, shapes, answers, rounds, cur, pin, revealed, done])

  function confirm(p) {
    cancelHold()
    let round = { guess: null, km: null, score: 0 }
    if (p) {
      const { km, at } = locate(p, shapes[answers[cur].i])
      const prov = km > 0 && places.some(([, pr], i) => pr === answers[cur].province && locate(p, shapes[i]).km === 0)
      round = { guess: p, at, km: Math.round(km), prov, score: scoreOf(km, prov) }
    }
    const next = [...rounds, round]
    setRounds(next)
    setPin(null)
    onChange?.(next)
    if (next.length === ROUNDS) onFinish(next.reduce((s, r) => s + r.score, 0))
  }

  // Press and hold on the map to drop the pin and confirm in one go.
  function cancelHold() {
    clearTimeout(hold.current?.t)
    hold.current = null
    setRing(null)
  }
  function startHold(e) {
    if (!playing || !map) return
    if (hold.current || !e.isPrimary) return cancelHold() // second finger → pinch
    const rect = mapRef.current.getBoundingClientRect()
    const px = [e.clientX - rect.left, e.clientY - rect.top]
    hold.current = { x: e.clientX, y: e.clientY, t: setTimeout(() => confirm(toLonLat(map.map.getCoordinateFromPixel(px))), HOLD_MS) }
    setRing(px)
  }
  function moveHold(e) {
    const h = hold.current
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) cancelHold()
  }

  function nextRound() {
    setCur(cur + 1)
    if (cur + 1 < ROUNDS) map?.view.fit(INDONESIA, { duration: 500 })
  }

  async function share() {
    const text = `📍 TapNusantara ${label}\n${total}/${ROUNDS * 100}\n${rounds.map((r) => emoji(r.score)).join('')}\n${location.origin}/games/tapnusantara`
    try {
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* share cancelled */ }
  }

  const a = answers[Math.min(cur, ROUNDS - 1)]
  const r = rounds[cur]
  const btn = 'bg-accent text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-40'
  const dist = (r) => (r.km == null ? "time's up" : r.km ? `${r.km} km${r.prov ? ' · same province' : ''}` : 'inside')
  const fact = useFact(revealed ? a.name : null)

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-2">
        {done ? (
          <p className="font-display text-xl font-bold text-ink">🏁 Results</p>
        ) : (
          <div>
            <p className="text-xs text-ink/50">Round {cur + 1}/{ROUNDS}{revealed && ` · ${a.province}`}</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-ink">{a.name}</p>
          </div>
        )}
        <div className="flex gap-1">
          {Array.from({ length: ROUNDS }, (_, i) => (
            <span key={i} className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold ${rounds[i] ? `${tint(rounds[i].score)} text-white` : 'border border-ink/15 text-ink/30'}`}>
              {rounds[i]?.score ?? i + 1}
            </span>
          ))}
        </div>
      </div>

      <div className="relative select-none" onContextMenu={(e) => e.preventDefault()}>
        <div
          ref={mapRef}
          onPointerDown={startHold} onPointerMove={moveHold} onPointerUp={cancelHold} onPointerCancel={cancelHold} onPointerLeave={cancelHold}
          className={`h-[calc(100dvh-12rem)] min-h-[320px] sm:h-[60vh] rounded-xl overflow-hidden border border-ink/10 bg-canvas ${playing ? 'cursor-crosshair' : ''}`}
        />
        {ring && <div className="pointer-events-none absolute w-16 h-16 rounded-full border-4 border-white bg-accent/40 animate-hold" style={{ left: ring[0], top: ring[1] }} />}
        {playing && <Countdown key={cur} secs={TIME} onEnd={() => confirm(pin)} className="absolute top-2 right-2 shadow-md" />}
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-between gap-2 bg-surface/90 backdrop-blur rounded-lg px-3 py-2 shadow-md">
            {done ? (
              <>
                <ul className="basis-full text-sm text-ink/70 max-h-32 overflow-y-auto">
                  {answers.map((x, i) => <li key={x.name}>{emoji(rounds[i].score)} {x.name} — {dist(rounds[i])} · <b className="text-ink">{rounds[i].score}</b></li>)}
                </ul>
                <p className="font-display text-lg font-bold text-ink">Total {total}<span className="text-ink/40 text-sm">/{ROUNDS * 100}</span></p>
                <div className="flex gap-2">
                  <button onClick={share} className={btn}>{copied ? '✅ Copied!' : '📤 Share'}</button>
                  {onRestart && <button onClick={onRestart} className="border border-ink/20 bg-surface px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent">New game</button>}
                </div>
              </>
            ) : revealed ? (
              <>
                {fact && (
                  <p className="basis-full text-xs text-ink/70 line-clamp-3">
                    💡 {fact} <a href={`https://id.wikipedia.org/wiki/${encodeURIComponent(wikiTitle(a.name))}`} target="_blank" rel="noreferrer" className="underline hover:text-accent">Wikipedia</a>
                  </p>
                )}
                <p className="text-ink">{emoji(r.score)} {r.km == null ? <b>⏰ Time&apos;s up</b> : r.km ? <><b>{r.km} km</b> away{r.prov && <span className="text-green-600"> · right province ✓</span>}</> : <b>Inside!</b>} · <b>+{r.score}</b></p>
                <button onClick={nextRound} className={btn}>{cur + 1 < ROUNDS ? 'Next →' : 'See results'}</button>
              </>
            ) : (
              <>
                <p className="text-sm text-ink/60">{pin ? 'Tap to move, or hold to confirm.' : 'Tap the map, or hold to confirm.'}</p>
                <button onClick={() => confirm(pin)} disabled={!pin || !shapes} className={btn}>Confirm</button>
              </>
            )}
        </div>
      </div>
    </>
  )
}

// Finished games, kept in this browser: { daily: { [date]: total }, practice: [total, …] }
const STATS = 'tapnusantara-stats'
const loadStats = () => ({ daily: {}, practice: [], ...load(STATS) })
function record(date, total) {
  const s = loadStats()
  if (date) s.daily[date] = total
  else s.practice.push(total)
  save(STATS, s)
}
function streak(daily) {
  const d = new Date()
  if (!(today() in daily)) d.setDate(d.getDate() - 1)
  let n = 0
  for (; d.toLocaleDateString('en-CA') in daily; d.setDate(d.getDate() - 1)) n++
  return n
}

function StatBlock({ title, totals, extra = [] }) {
  const avg = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0
  const cells = [['Played', totals.length], ['Average', avg], ['Best', totals.length ? Math.max(...totals) : 0], ...extra]
  const last = totals.slice(-14)
  return (
    <section>
      <h3>{title}</h3>
      <div className="mt-1 grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${cells.length}, 1fr)` }}>
        {cells.map(([k, v]) => (
          <div key={k} className="rounded-lg bg-surface py-2">
            <p className="font-display text-xl font-bold text-ink tabular-nums">{v}</p>
            <p className="text-xs text-ink/50">{k}</p>
          </div>
        ))}
      </div>
      {last.length > 0 && (
        <div className="mt-2 flex h-16 items-end gap-1">
          {last.map((t, i) => <div key={i} title={t} className={`flex-1 max-w-6 rounded-t ${tint(t / ROUNDS)}`} style={{ height: `${Math.max(4, t / ROUNDS)}%` }} />)}
        </div>
      )}
      {last.length > 0 && <p className="text-xs text-ink/40">Last {last.length} games</p>}
    </section>
  )
}

function StatsButton() {
  const [stats, setStats] = useState(null)
  const days = stats && Object.keys(stats.daily).sort()
  return (
    <>
      <button onClick={() => setStats(loadStats())} title="Stats" aria-label="Stats"
        className="shrink-0 w-9 h-9 rounded-full border border-ink/15 text-ink/70 hover:border-accent">📊</button>
      {stats && (
        <Sheet title="📊 Your stats" onClose={() => setStats(null)}>
          <StatBlock title="📅 Daily" totals={days.map((d) => stats.daily[d])} extra={[['Streak', streak(stats.daily)]]} />
          <StatBlock title="🎯 Practice" totals={stats.practice} />
          <p className="text-xs text-ink/50">Scores out of {ROUNDS * 100}. Saved in this browser only.</p>
        </Sheet>
      )}
    </>
  )
}

function Daily() {
  const date = today()
  const key = `tapnusantara-v2-${date}`
  const answers = useMemo(() => pick(`tap-${date}`), [date])
  return <Game answers={answers} initial={load(key) || []} onChange={(r) => save(key, r)} onFinish={(t) => record(date, t)} label={date} />
}

function Practice() {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const answers = useMemo(() => pick(seed), [seed])
  return <Game key={seed} answers={answers} onFinish={(t) => record(null, t)} onRestart={() => setSeed(String(Math.random()))} label="(practice)" />
}

// Learn mode: every kab/kota on the map, searchable, with a fact for whatever you pick.
const STEP_MS = 8000 // auto-play: time on each tour stop
const PROVINCES = [...new Set(places.map((p) => p[1]))].sort()
const baseArea = new Style({ fill: new Fill({ color: 'rgba(255, 255, 255, 0.04)' }), stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.55)', width: 1 }) })
const provArea = new Style({ fill: new Fill({ color: 'rgba(250, 204, 21, 0.18)' }), stroke: new Stroke({ color: '#facc15', width: 1.5 }) })
function exploreStyle(f, res) {
  const s = f.get('s')
  return [s === 'sel' ? areaStyle : s === 'prov' ? provArea : baseArea, ...(s === 'sel' || res < 500 ? [f.get('label')] : [])]
}

// Fixed overview of all Indonesia with a dot at `at`, for context while the main map is zoomed in.
const dotStyle = new Style({ image: new CircleStyle({ radius: 4, fill: new Fill({ color: '#ef4444' }), stroke: new Stroke({ color: '#fff', width: 1.5 }) }) })
function useInset(ref, at) {
  const [dot] = useState(() => new Feature())
  useEffect(() => {
    const m = new Map({
      target: ref.current, controls: [], interactions: [], view: new View(),
      layers: [new TileLayer({ source: new XYZ({ url: SAT }) }), new VectorLayer({ source: new VectorSource({ features: [dot] }), style: dotStyle })],
    })
    m.getView().fit(INDONESIA)
    return () => m.setTarget(null)
  }, [ref, dot])
  useEffect(() => { dot.setGeometry(at && new Point(at)) }, [dot, at])
}

function Explore() {
  const mapRef = useRef(null)
  const [shapes, setShapes] = useState(null)
  const [sel, setSel] = useState(null) // { prov, i? }
  const [q, setQ] = useState('')
  const [tour, setTour] = useState(null) // { list: 10 random places, k: current step }
  useEffect(() => { loadShapes().then(setShapes) }, [])
  const go = (t) => { setTour(t); setSel({ i: t.list[t.k], prov: places[t.list[t.k]][1] }) }
  function startTour() {
    const s = new Set()
    while (s.size < 10) s.add(Math.floor(Math.random() * places.length))
    go({ list: [...s], k: 0 })
  }
  const touring = tour && sel?.i === tour.list[tour.k]
  const [auto, setAuto] = useState(false)
  useEffect(() => {
    if (!auto || !touring || tour.k + 1 >= tour.list.length) return
    const t = setTimeout(() => go({ ...tour, k: tour.k + 1 }), STEP_MS)
    return () => clearTimeout(t)
  }, [auto, touring, tour])
  const map = useMap(mapRef, (p) => {
    const i = shapes?.findIndex((mp) => locate(p, mp).km === 0)
    if (i >= 0) setSel({ i, prov: places[i][1], tap: true }) // tapped: highlight without moving the map
  })

  const feats = useMemo(() => shapes?.map((mp, i) => {
    const f = new Feature(new MultiPolygon(mp).transform('EPSG:4326', 'EPSG:3857'))
    const label = labelStyle(places[i][0])
    label.setGeometry(new Point(labelAt(f.getGeometry())))
    f.set('label', label)
    f.setStyle(exploreStyle)
    return f
  }), [shapes])
  useEffect(() => {
    if (!map || !feats) return
    map.source.clear()
    map.source.addFeatures(feats)
  }, [map, feats])

  useEffect(() => {
    if (!map || !feats) return
    const ext = createEmpty()
    feats.forEach((f, i) => {
      const s = sel?.i === i ? 'sel' : places[i][1] === sel?.prov ? 'prov' : null
      f.set('s', s)
      if (sel?.i == null ? s : s === 'sel') extend(ext, f.getGeometry().getExtent())
    })
    if (!sel?.tap) map.view.fit(isEmpty(ext) ? INDONESIA : ext, { padding: [40, 40, 170, 40], maxZoom: 9, duration: 500 })
  }, [map, feats, sel])

  const needle = q.trim().toLowerCase()
  const has = (s) => s.toLowerCase().includes(needle)
  const results = needle.length < 2 ? [] : [
    ...PROVINCES.filter(has).map((prov) => ({ prov })),
    ...places.flatMap(([name, prov], i) => (has(name) ? [{ i, prov }] : [])),
  ].slice(0, 8)
  const pick = (r) => { setSel(r); setQ('') }

  const name = sel && (sel.i != null ? places[sel.i][0] : sel.prov)
  const insetRef = useRef(null)
  const at = useMemo(() => {
    if (!feats || !sel) return null
    if (sel.i != null) return labelAt(feats[sel.i].getGeometry())
    const ext = createEmpty()
    feats.forEach((f, i) => places[i][1] === sel.prov && extend(ext, f.getGeometry().getExtent()))
    return getCenter(ext)
  }, [feats, sel])
  useInset(insetRef, at)
  const fact = useFact(name)
  const kabs = sel ? places.flatMap(([n, p], i) => (p === sel.prov ? [{ i, n }] : [])) : []

  return (
    <>
      <div className="relative mb-2 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Cari provinsi atau kab/kota…"
          className="min-w-0 flex-1 rounded-lg border border-ink/15 bg-surface px-3 py-2 text-ink outline-none focus:border-accent" />
        <button onClick={startTour} disabled={!shapes} title="Visit 10 random kab/kota" className="shrink-0 rounded-lg bg-accent px-3 font-semibold text-white hover:opacity-90 disabled:opacity-40">🎲 Tour</button>
        {results.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 rounded-lg border border-ink/10 bg-surface shadow-lg overflow-hidden">
            {results.map((r) => (
              <li key={r.i ?? r.prov}>
                <button onClick={() => pick(r)} className="w-full text-left px-3 py-2 hover:bg-canvas">
                  {r.i != null ? <>{places[r.i][0]} <span className="text-xs text-ink/50">· {r.prov}</span></> : <><b>{r.prov}</b> <span className="text-xs text-ink/50">· provinsi</span></>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative">
        <div ref={mapRef} className="h-[calc(100dvh-12rem)] min-h-[320px] sm:h-[60vh] rounded-xl overflow-hidden border border-ink/10 bg-canvas" />
        <div ref={insetRef} className={`pointer-events-none absolute left-2 top-2 h-[4.5rem] w-48 overflow-hidden rounded-md border-2 border-white/80 shadow-md transition-opacity ${at ? '' : 'opacity-0'}`} />
        <div className="absolute inset-x-2 bottom-2 bg-surface/90 backdrop-blur rounded-lg px-3 py-2 shadow-md text-sm">
          {!shapes ? <p className="text-ink/60">Memuat peta…</p> : !sel ? <p className="text-ink/60">Tap a kabupaten/kota, or search for a province.</p> : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-lg font-bold text-ink">{name}</p>
                <button onClick={() => setSel(null)} aria-label="Close" className="text-ink/40 hover:text-ink">✕</button>
              </div>
              {sel.i != null
                ? <button onClick={() => setSel({ prov: sel.prov })} className="text-xs text-accent hover:underline">{sel.prov} →</button>
                : <p className="text-xs text-ink/50">{kabs.length} kabupaten/kota</p>}
              {fact && (
                <p className="mt-1 text-xs text-ink/70 line-clamp-3">
                  💡 {fact} <a href={`https://id.wikipedia.org/wiki/${encodeURIComponent(wikiTitle(name))}`} target="_blank" rel="noreferrer" className="underline hover:text-accent">Wikipedia</a>
                </p>
              )}
              {touring && auto && tour.k + 1 < tour.list.length && (
                <div className="mt-2 h-1 rounded-full bg-ink/10 overflow-hidden">
                  <div key={tour.k} className="h-full bg-accent" style={{ animation: `tour-grow ${STEP_MS}ms linear` }} />
                </div>
              )}
              {touring && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button onClick={() => go({ ...tour, k: tour.k - 1 })} disabled={!tour.k} className="rounded-lg border border-ink/20 px-4 py-2 font-semibold text-ink disabled:opacity-40">←</button>
                  <button onClick={() => setAuto(!auto)} title={auto ? 'Pause' : 'Auto-play'} className="flex items-center gap-2 rounded-lg border border-ink/20 px-3 py-2 text-ink">
                    <span className="w-4">{auto ? '⏸' : '▶'}</span>
                    <span className="text-xs text-ink/60">{tour.k + 1}/{tour.list.length}</span>
                  </button>
                  {tour.k + 1 < tour.list.length
                    ? <button onClick={() => go({ ...tour, k: tour.k + 1 })} className="rounded-lg bg-accent px-4 py-2 font-semibold text-white hover:opacity-90">Next →</button>
                    : <button onClick={startTour} className="rounded-lg bg-accent px-4 py-2 font-semibold text-white hover:opacity-90">New tour 🎲</button>}
                </div>
              )}
              {sel.i == null && (
                <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
                  {kabs.map((k) => <button key={k.i} onClick={() => setSel({ i: k.i, prov: sel.prov })} className="shrink-0 rounded-full border border-ink/15 bg-surface px-2.5 py-1 text-xs text-ink hover:border-accent">{k.n}</button>)}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

const help = (
  <>
    <p>Tap where each kabupaten/kota is on the map. {ROUNDS} places a day, {TIME} seconds each.</p>
    <ul>
      <li>Tap to drop a pin, tap again to move it, hold to confirm.</li>
      <li>Up to 100 points per place: inside the border scores full, the further away the fewer.</li>
      <li>Landing in the right province scores as if you were half as far away.</li>
      <li>After each round you get a fun fact from Wikipedia.</li>
      <li><b>Learn</b>: explore every kab/kota on the map, search a province or place, and tap one for its fun fact. 🎲 Tour visits 10 random places; ▶ plays it on its own.</li>
    </ul>
    <p className="text-ink/50">Inspired by <a href="https://maptap.gg" target="_blank" rel="noreferrer" className="underline hover:text-accent">maptap.gg</a>.</p>
  </>
)

export default function TapNusantara() {
  const [mode, setMode] = useState('daily')
  return (
    <div className="min-h-screen bg-paper font-body">
      <AppHeader help={help} title="📍 TapNusantara"><StatsButton /></AppHeader>
      <main className="max-w-5xl mx-auto px-4 pt-4">
        <div className="flex justify-end mb-3">
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice', 'learn'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        {mode === 'daily' ? <Daily key="daily" /> : mode === 'practice' ? <Practice key="practice" /> : <Explore />}
        <p className="py-3 pb-6 text-center text-xs text-ink/40">
          Koordinat dari <a href="https://www.wikidata.org" className="underline hover:text-accent">Wikidata</a> (CC0) · Fakta dari <a href="https://id.wikipedia.org" className="underline hover:text-accent">Wikipedia</a> (CC BY-SA) · Peta © OpenFreeMap, OpenStreetMap
        </p>
      </main>
    </div>
  )
}
