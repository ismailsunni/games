import 'ol/ol.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import Map from 'ol/Map'
import View from 'ol/View'
import VectorTileLayer from 'ol/layer/VectorTile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import LineString from 'ol/geom/LineString'
import { Attribution } from 'ol/control'
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj'
import { boundingExtent } from 'ol/extent'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import { applyBackground, applyStyle } from 'ol-mapbox-style'
import places from '../data/wilayah.json'

const ROUNDS = 5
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
  while (out.size < ROUNDS) out.add(places[Math.floor(rand() * places.length)])
  return [...out].map(([name, province, lat, lng]) => ({ name, province, lat, lng }))
}

function distKm([lng1, lat1], [lng2, lat2]) {
  const r = (d) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

const scoreOf = (km) => Math.round(100 * Math.exp(-km / 300))
const emoji = (s) => (s >= 80 ? '🟩' : s >= 50 ? '🟨' : s >= 20 ? '🟧' : '🟥')

const pinStyle = (color, label) => new Style({
  image: new CircleStyle({ radius: 7, fill: new Fill({ color }), stroke: new Stroke({ color: '#fff', width: 2 }) }),
  text: label && new Text({ text: label, offsetY: -16, font: 'bold 12px Inter, sans-serif', fill: new Fill({ color: '#111' }), stroke: new Stroke({ color: '#fff', width: 3 }) }),
})
const lineStyle = new Style({ stroke: new Stroke({ color: '#64748b', width: 2, lineDash: [6, 6] }) })

let baseStyle
const loadBaseStyle = () => (baseStyle ??= fetch('https://tiles.openfreemap.org/styles/liberty')
  .then((r) => r.json())
  .then((s) => ({ ...s, layers: s.layers.filter((l) => l.type === 'background' || (l.source === 'openmaptiles' && l.type !== 'symbol')) })))

function useMap(ref, onTap) {
  const [api, setApi] = useState(null)
  const tapRef = useRef(onTap)
  useEffect(() => { tapRef.current = onTap })

  useEffect(() => {
    const base = new VectorTileLayer({ declutter: false })
    loadBaseStyle().then((style) => { applyStyle(base, style, 'openmaptiles'); applyBackground(base, style) })
    const source = new VectorSource()
    const view = new View({ extent: INDONESIA, constrainOnlyCenter: true, maxZoom: 12 })
    const map = new Map({
      target: ref.current,
      layers: [base, new VectorLayer({ source })],
      controls: [new Attribution({ collapsible: true, collapsed: true })],
      view,
    })
    view.fit(INDONESIA)
    map.on('click', (e) => tapRef.current(toLonLat(e.coordinate)))
    setApi({ source, view })
    return () => map.setTarget(null)
  }, [ref])

  return api
}

function Game({ answers, initial = [], onChange, onRestart, label }) {
  const mapRef = useRef(null)
  const [rounds, setRounds] = useState(initial)
  const [cur, setCur] = useState(Math.min(initial.length, ROUNDS))
  const [pin, setPin] = useState(null)
  const [copied, setCopied] = useState(false)
  const done = cur >= ROUNDS
  const revealed = rounds.length > cur
  const total = rounds.reduce((s, r) => s + r.score, 0)
  const map = useMap(mapRef, (p) => !revealed && !done && setPin(p))

  useEffect(() => {
    if (!map) return
    const { source, view } = map
    source.clear()
    const shown = done ? answers.map((a, i) => [a, rounds[i]]) : [[answers[cur], revealed ? rounds[cur] : null]]
    const coords = []
    for (const [a, r] of shown) {
      if (!r) continue
      const g = fromLonLat(r.guess), t = fromLonLat([a.lng, a.lat])
      coords.push(g, t)
      const line = new Feature(new LineString([g, t])); line.setStyle(lineStyle)
      const gp = new Feature(new Point(g)); gp.setStyle(pinStyle('#3b82f6'))
      const tp = new Feature(new Point(t)); tp.setStyle(pinStyle('#ef4444', a.name))
      source.addFeatures([line, gp, tp])
    }
    if (!revealed && !done && pin) {
      const p = new Feature(new Point(fromLonLat(pin))); p.setStyle(pinStyle('#3b82f6'))
      source.addFeature(p)
    }
    if (coords.length) view.fit(boundingExtent(coords), { padding: [60, 40, 60, 40], maxZoom: 8, duration: 500 })
  }, [map, answers, rounds, cur, pin, revealed, done])

  function confirm() {
    const a = answers[cur]
    const km = distKm(pin, [a.lng, a.lat])
    const next = [...rounds, { guess: pin, km: Math.round(km), score: scoreOf(km) }]
    setRounds(next)
    setPin(null)
    onChange?.(next)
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

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-2">
        {done ? (
          <p className="font-display text-xl font-bold text-ink">Total {total}<span className="text-ink/40 text-base">/{ROUNDS * 100}</span></p>
        ) : (
          <div>
            <p className="text-xs text-ink/50">Round {cur + 1}/{ROUNDS}{revealed && ` · ${a.province}`}</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-ink">{a.name}</p>
          </div>
        )}
        <div className="flex gap-1">
          {Array.from({ length: ROUNDS }, (_, i) => (
            <span key={i} className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold ${rounds[i] ? 'bg-ink/10 text-ink' : 'border border-ink/15 text-ink/30'}`}>
              {rounds[i]?.score ?? i + 1}
            </span>
          ))}
        </div>
      </div>

      <div ref={mapRef} className={`h-[60vh] rounded-xl overflow-hidden border border-ink/10 bg-canvas ${!revealed && !done ? 'cursor-crosshair' : ''}`} />

      <div className="flex flex-wrap items-center justify-between gap-2 py-3">
        {done ? (
          <>
            <ul className="text-sm text-ink/70">
              {answers.map((x, i) => <li key={x.name}>{emoji(rounds[i].score)} {x.name} — {rounds[i].km} km · <b className="text-ink">{rounds[i].score}</b></li>)}
            </ul>
            <div className="flex gap-2">
              <button onClick={share} className={btn}>{copied ? '✅ Copied!' : '📤 Share'}</button>
              {onRestart && <button onClick={onRestart} className="border border-ink/20 px-4 py-2 rounded-lg font-semibold text-ink hover:border-accent">New game</button>}
            </div>
          </>
        ) : revealed ? (
          <>
            <p className="text-ink">{emoji(r.score)} <b>{r.km} km</b> away · <b>+{r.score}</b></p>
            <button onClick={nextRound} className={btn}>{cur + 1 < ROUNDS ? 'Next →' : 'See results'}</button>
          </>
        ) : (
          <>
            <p className="text-sm text-ink/60">{pin ? 'Tap again to move your pin.' : 'Tap the map where you think it is.'}</p>
            <button onClick={confirm} disabled={!pin} className={btn}>Confirm</button>
          </>
        )}
      </div>
    </>
  )
}

function Daily() {
  const date = today()
  const key = `tapnusantara-${date}`
  const answers = useMemo(() => pick(`tap-${date}`), [date])
  return <Game answers={answers} initial={load(key) || []} onChange={(r) => save(key, r)} label={date} />
}

function Practice() {
  const [seed, setSeed] = useState(() => String(Math.random()))
  const answers = useMemo(() => pick(seed), [seed])
  return <Game key={seed} answers={answers} onRestart={() => setSeed(String(Math.random()))} label="(practice)" />
}

export default function TapNusantara() {
  const [mode, setMode] = useState('daily')
  return (
    <div className="min-h-screen bg-paper font-body">
      <header className="app-header px-4 py-3 flex items-center gap-3">
        <a href="/games/" className="back-link">← Games</a>
        <h1 className="font-display text-lg sm:text-xl font-bold text-ink whitespace-nowrap">📍 TapNusantara</h1>
      </header>
      <main className="max-w-5xl mx-auto px-4 pt-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <p className="text-sm text-ink/60">Tap where each kabupaten/kota is on the map. Up to 100 points per round, the closer the better.</p>
          <div className="shrink-0 flex rounded-lg border border-ink/10 overflow-hidden text-sm">
            {['daily', 'practice'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 font-semibold capitalize ${mode === m ? 'bg-ink text-paper' : 'text-ink/60'}`}>{m}</button>
            ))}
          </div>
        </div>
        {mode === 'daily' ? <Daily key="daily" /> : <Practice key="practice" />}
        <p className="pb-6 text-center text-xs text-ink/40">
          Koordinat dari <a href="https://www.wikidata.org" className="underline hover:text-accent">Wikidata</a> (CC0) · Peta © OpenFreeMap, OpenStreetMap
        </p>
      </main>
    </div>
  )
}
