import data from '../data/clubs.json'
import { rng, shuffle } from './rng'

// Shared by Map FC and Logo FC.
export const MULT = [1, 1, 2, 3, 3] // harder rounds count more
export const ROUNDS = MULT.length
export const MAX = 100 * MULT.reduce((a, b) => a + b)

export const LEAGUES = {
  eng: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League', esp: '🇪🇸 La Liga', ita: '🇮🇹 Serie A', ger: '🇩🇪 Bundesliga', fra: '🇫🇷 Ligue 1',
  por: '🇵🇹 Primeira Liga', ned: '🇳🇱 Eredivisie', tur: '🇹🇷 Süper Lig', bel: '🇧🇪 Pro League', sco: '🏴󠁧󠁢󠁳󠁣󠁴󠁿 Premiership',
  gre: '🇬🇷 Super League', sui: '🇨🇭 Super League', aut: '🇦🇹 Bundesliga', den: '🇩🇰 Superliga',
  idn: '🇮🇩 Super League', idn2: '🇮🇩 Championship', jpn: '🇯🇵 J1 League', kor: '🇰🇷 K League 1', ksa: '🇸🇦 Pro League',
  tha: '🇹🇭 Thai League 1', ind: '🇮🇳 Super League', aus: '🇦🇺 A-League', usa: '🇺🇸 MLS', mex: '🇲🇽 Liga MX',
  bra: '🇧🇷 Série A', arg: '🇦🇷 Primera División', egy: '🇪🇬 Premier League', rsa: '🇿🇦 Premiership', mar: '🇲🇦 Botola',
}
const BIG5 = ['eng', 'esp', 'ita', 'ger', 'fra']
// km (Map FC): distance at which a guess drops to 37 points, so small areas need more precision.
export const PACKS = {
  world: { name: '🌍 World', km: 1500, leagues: Object.keys(LEAGUES).filter((l) => l !== 'idn2') },
  europe: { name: '🇪🇺 Europe', km: 500, leagues: [...BIG5, 'por', 'ned', 'tur', 'bel', 'sco', 'gre', 'sui', 'aut', 'den'] },
  big5: { name: '⭐ Big 5 leagues', km: 400, leagues: BIG5 },
  indonesia: { name: '🇮🇩 Indonesia', km: 400, leagues: ['idn', 'idn2'] },
  asia: { name: '🌏 Asia & Australia', km: 1200, leagues: ['idn', 'jpn', 'kor', 'ksa', 'tha', 'ind', 'aus'] },
  americas: { name: '🌎 Americas', km: 1200, leagues: ['usa', 'mex', 'bra', 'arg'] },
  ...Object.fromEntries(BIG5.map((l) => [l, { name: LEAGUES[l], km: 150, leagues: [l] }])),
}

// Most popular clubs first (scripts/build-clubs.py).
export const clubs = data.map(([slug, name, stadium, league, lat, lng]) => ({ slug, name, stadium, league, at: [lng, lat] }))
export const inPack = (pack) => clubs.filter((c) => PACKS[pack].leagues.includes(c.league))
export const logo = (c) => `${import.meta.env.BASE_URL}clubs/${c.slug}.webp`

// Round N draws from the Nth fifth of the pack, famous → obscure. Dailies walk through each fifth in a fixed
// shuffled order, so a club only returns once its whole fifth has been played.
export function pick(seed, pack, day) {
  const list = inPack(pack)
  return MULT.map((_, k) => {
    const tier = list.slice(Math.floor((k * list.length) / ROUNDS), Math.floor(((k + 1) * list.length) / ROUNDS))
    return day == null ? tier[Math.floor(Math.random() * tier.length)] : shuffle(tier, rng(`${seed}-${pack}-${k}`))[day % tier.length]
  })
}

export const emoji = (s) => (s ? [...'🥶🫠🙈😅🤔👍😎🎉🤩🔥🎯'][Math.floor(s / 10)] : '💀') // per 10 points
export const tint = (s) => (s >= 80 ? 'bg-green-500' : s >= 50 ? 'bg-yellow-400' : s >= 20 ? 'bg-orange-500' : 'bg-red-500')
