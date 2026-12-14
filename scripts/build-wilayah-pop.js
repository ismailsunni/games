// Adds population and area (km²) as columns 5 and 6 of src/data/wilayah.json, for TapNusantara difficulty.
// Population: WorldPop 2020 1 km density grid, UN-adjusted (CC BY 4.0), summed over each kab/kota shape.
//   curl -LO https://data.worldpop.org/GIS/Population_Density/Global_2000_2020_1km_UNadj/2020/IDN/idn_pd_2020_1km_UNadj_ASCII_XYZ.zip
//   unzip idn_pd_2020_1km_UNadj_ASCII_XYZ.zip && node scripts/build-wilayah-pop.js idn_pd_2020_1km_UNadj_ASCII_XYZ.csv
import fs from 'node:fs'
import readline from 'node:readline'

const FILE = 'src/data/wilayah.json'
const places = JSON.parse(fs.readFileSync(FILE))
const decode = (r) => {
  const out = []
  for (let i = 0, x = 0, y = 0; i < r.length; i += 2) out.push([(x += r[i]) / 1000, (y += r[i + 1]) / 1000])
  return out
}
const shapes = JSON.parse(fs.readFileSync('src/data/wilayah-shapes.json')).map((mp) => mp.map((p) => p.map(decode)))
const KM = 111.32, CELL = 1 / 120 // grid step: 30 arc-seconds

const ringArea = (r) => {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1])
  return Math.abs(a / 2) * KM * KM * Math.cos((r[0][1] * Math.PI) / 180)
}
const area = shapes.map((mp) => mp.reduce((s, [outer, ...holes]) => s + ringArea(outer) - holes.reduce((h, r) => h + ringArea(r), 0), 0))

// Index every polygon by the 1° squares its bounding box touches.
const index = {}
shapes.forEach((mp, i) => mp.forEach((poly) => {
  const xs = poly[0].map((p) => p[0]), ys = poly[0].map((p) => p[1])
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  for (let x = Math.floor(box[0]); x <= box[2]; x++) for (let y = Math.floor(box[1]); y <= box[3]; y++) (index[`${x},${y}`] ??= []).push([i, poly, box])
}))
const inside = (x, y, poly) => {
  let c = false
  for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i]
    if ((by > y) !== (ay > y) && x < ((ax - bx) * (y - by)) / (ay - by) + bx) c = !c
  }
  return c
}

const pop = places.map(() => 0)
let lost = 0
for await (const line of readline.createInterface({ input: fs.createReadStream(process.argv[2]) })) {
  const [x, y, z] = line.split(',').map(Number)
  if (!(z > 0)) continue
  const people = z * (CELL * KM) ** 2 * Math.cos((y * Math.PI) / 180)
  const hit = (index[`${Math.floor(x)},${Math.floor(y)}`] || []).find(([, poly, b]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inside(x, y, poly))
  if (hit) pop[hit[0]] += people
  else lost += people
}
places.forEach((p, i) => { p[4] = Math.round(pop[i]); p[5] = Math.round(area[i]) })
fs.writeFileSync(FILE, JSON.stringify(places))
console.log(`total ${Math.round(pop.reduce((a, b) => a + b))}, outside every shape ${Math.round(lost)}, empty: ${places.filter((p) => !p[4]).map((p) => p[0])}`)
