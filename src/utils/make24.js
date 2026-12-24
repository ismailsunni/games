// Values are exact fractions [numerator, denominator], so 8 ÷ (3 − 8 ÷ 3) really is 24.
export const OPS = {
  '+': ([a, b], [c, d]) => [a * d + c * b, b * d],
  '−': ([a, b], [c, d]) => [a * d - c * b, b * d],
  '×': ([a, b], [c, d]) => [a * c, b * d],
  '÷': ([a, b], [c, d]) => [a * d, b * c],
}
export const is24 = ([n, d]) => n === 24 * d

// Every distinct next step [i, j, op, remaining values]; equal numbers are interchangeable, so they count once.
function moves(vals) {
  const seen = new Set(), out = []
  for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals.length; j++) for (const op in OPS) {
    if (i === j || (i > j && (op === '+' || op === '×'))) continue
    const v = OPS[op](vals[i], vals[j])
    const pair = [vals[i], vals[j]].map(([n, d]) => n / d)
    if (op === '+' || op === '×') pair.sort((a, b) => a - b)
    const key = pair.join(op)
    if (!v[1] || seen.has(key)) continue
    seen.add(key)
    out.push([i, j, op, [...vals.filter((_, k) => k !== i && k !== j), v]])
  }
  return out
}

// Ways to reach 24: all of them, and those that never leave whole numbers.
const memo = new Map()
function ways(vals) {
  const key = vals.map(([n, d]) => n / d).sort((a, b) => a - b).join()
  if (memo.has(key)) return memo.get(key)
  const r = { all: 0, whole: 0 }
  if (vals.length === 1) r.all = r.whole = is24(vals[0]) ? 1 : 0
  else for (const [, , , rest] of moves(vals)) {
    const w = ways(rest)
    const [n, d] = rest.at(-1)
    r.all += w.all
    if (n % d === 0) r.whole += w.whole
  }
  memo.set(key, r)
  return r
}

// First step [i, j, op] of a solution, staying in whole numbers when possible.
export function firstStep(vals) {
  const ms = moves(vals)
  const whole = ([, , , rest]) => rest.at(-1)[0] % rest.at(-1)[1] === 0 && ways(rest).whole
  return (ms.find(whole) ?? ms.find((m) => ways(m[3]).all)).slice(0, 3)
}

export const toTile = (n) => ({ v: [n, 1], expr: String(n) })
export const merge = (a, b, op) => ({ v: OPS[op](a.v, b.v), expr: `(${a.expr} ${op} ${b.expr})` })

export function solution(nums) {
  let tiles = nums.map(toTile)
  while (tiles.length > 1) {
    const [i, j, op] = firstStep(tiles.map((t) => t.v))
    tiles = [...tiles.filter((_, k) => k !== i && k !== j), merge(tiles[i], tiles[j], op)]
  }
  return tiles[0].expr.slice(1, -1)
}

function rng(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

// All 566 solvable hands of 1–10 split into easy, medium and hard, each in a fixed shuffled order.
// Fewer ways = harder; hands that need fractions are the hardest.
let cache
function levels() {
  if (cache) return cache
  const hands = []
  for (let a = 1; a <= 10; a++) for (let b = a; b <= 10; b++) for (let c = b; c <= 10; c++) for (let d = c; d <= 10; d++) {
    const nums = [a, b, c, d]
    const w = ways(nums.map((n) => [n, 1]))
    if (w.all) hands.push({ nums, ...w })
  }
  hands.sort((x, y) => !x.whole - !y.whole || y.all - x.all)
  const rand = rng('make24')
  return (cache = [0, 1, 2].map((k) => {
    const level = hands.slice(Math.floor((k * hands.length) / 3), Math.floor(((k + 1) * hands.length) / 3)).map((h) => h.nums)
    for (let i = level.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [level[i], level[j]] = [level[j], level[i]]
    }
    return level
  }))
}

// Walks through each level one hand a day, so a puzzle only returns after about 188 days.
export const daily = (date) => levels().map((l) => l[(Date.parse(date) / 864e5) % l.length])
export const practice = () => levels().map((l) => l[Math.floor(Math.random() * l.length)])
