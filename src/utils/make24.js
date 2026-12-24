// Values are exact fractions [numerator, denominator], so 8 ÷ (3 − 8 ÷ 3) really is 24.
export const OPS = {
  '+': ([a, b], [c, d]) => [a * d + c * b, b * d],
  '−': ([a, b], [c, d]) => [a * d - c * b, b * d],
  '×': ([a, b], [c, d]) => [a * c, b * d],
  '÷': ([a, b], [c, d]) => [a * d, b * c],
}
export const is24 = ([n, d]) => n === 24 * d

// Number of ways to reach 24 (fewer = harder) and the first step [i, j, op] of one of them.
export function solve(vals) {
  if (vals.length === 1) return { n: is24(vals[0]) ? 1 : 0 }
  let n = 0, step
  for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals.length; j++) for (const op in OPS) {
    if (i === j || (i > j && (op === '+' || op === '×'))) continue
    const v = OPS[op](vals[i], vals[j])
    if (!v[1]) continue
    const ways = solve([...vals.filter((_, k) => k !== i && k !== j), v]).n
    if (ways) { n += ways; step ??= [i, j, op] }
  }
  return { n, step }
}

export const toTile = (n) => ({ v: [n, 1], expr: String(n) })
export const merge = (a, b, op) => ({ v: OPS[op](a.v, b.v), expr: `(${a.expr} ${op} ${b.expr})` })

export function solution(nums) {
  let tiles = nums.map(toTile)
  while (tiles.length > 1) {
    const [i, j, op] = solve(tiles.map((t) => t.v)).step
    tiles = [...tiles.filter((_, k) => k !== i && k !== j), merge(tiles[i], tiles[j], op)]
  }
  return tiles[0].expr.slice(1, -1)
}

// Draws random solvable hands of 1–10 and picks `count` of them, from easy to hard.
export function pick(rand, count) {
  const hands = new Map()
  while (hands.size < 30) {
    const nums = Array.from({ length: 4 }, () => 1 + Math.floor(rand() * 10))
    const { n } = solve(nums.map((x) => [x, 1]))
    if (n) hands.set([...nums].sort().join(), { nums, n })
  }
  const sorted = [...hands.values()].sort((a, b) => b.n - a.n)
  return Array.from({ length: count }, (_, i) => sorted[Math.floor(((i + 0.5) / count) * sorted.length)].nums)
}
