const NICKNAMES = {
  'man utd': 'england-manchester-united', 'man united': 'england-manchester-united', 'man u': 'england-manchester-united',
  'man city': 'england-manchester-city', spurs: 'england-tottenham', gunners: 'england-arsenal', villa: 'england-aston-villa',
  barca: 'spain-barcelona', atleti: 'spain-atletico-madrid', juve: 'italy-juventus', 'inter milan': 'italy-inter',
  'ac milan': 'italy-milan', bvb: 'germany-borussia-dortmund', gladbach: 'germany-borussia-monchengladbach', om: 'france-marseille',
}

const FILLER = new Set(['fc', 'cf', 'sc', 'afc', 'ac', 'club'])
const LETTERS = { ø: 'o', ı: 'i', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae' }
export const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').replace(/[øıłđßæ]/g, (c) => LETTERS[c])
  .split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w)).join(' ')

function typos(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]))
    row = next
  }
  return row[b.length]
}

// Finds the club someone meant: exact name or nickname, then part of a name, then the closest spelling.
// Returns { club }, or { many: true } when several clubs fit equally well, or {} when none does.
export function matchClub(text, clubs) {
  const q = norm(text)
  if (q.length < 2) return {}
  const nick = clubs.find((c) => c.slug === NICKNAMES[text.trim().toLowerCase()])
  if (nick) return { club: nick }
  // The logo site's id often has the longer name: "france-paris-saint-germain" for PSG.
  const list = clubs.map((c) => ({ club: c, names: [norm(c.name), norm(c.slug.replace(/^((saudi|south|new)-)?[a-z]+-/, ''))] }))
  const words = q.split(' ')
  const has = (test) => (x) => x.names.some((n) => words.every((w) => n.split(' ').some((m) => test(m, w))))
  for (const test of [(x) => x.names[0] === q, (x) => x.names[1] === q, has((m, w) => m === w), has((m, w) => m.startsWith(w))]) {
    const hits = list.filter(test)
    if (hits.length) return hits.length === 1 ? { club: hits[0].club } : { many: true }
  }
  const ranked = list.map((x) => ({ club: x.club, d: Math.min(...x.names.flatMap((n) => [n, ...n.split(' ').filter((w) => w.length > 4)]).map((n) => typos(q, n))) }))
    .sort((a, b) => a.d - b.d)
  if (ranked[0].d > Math.min(3, Math.floor(q.length / 4))) return {}
  return ranked[1]?.d === ranked[0].d ? { many: true } : { club: ranked[0].club }
}
