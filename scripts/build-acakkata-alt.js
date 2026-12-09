// Fills `alt` in src/data/acakkata.json: KBBI words that are anagrams of an AcakKata answer, accepted as correct too.
// Usage: node scripts/build-acakkata-alt.js list_1.0.0.txt  (from github.com/damzaky/kumpulan-kata-bahasa-indonesia-KBBI)
import fs from 'fs'

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const file = 'src/data/acakkata.json'
const data = read(file)
const k = read('src/data/kata5.json')
const answers = [...k.answers.split(' '), ...read('src/data/semantika.json').answers.split(' '), ...data.long.split(' ')]
const key = (w) => [...w].sort().join('')
const keys = new Set(answers.map(key))
const known = new Set([...answers, ...k.valid.split(' ')])
data.alt = [...new Set(fs.readFileSync(process.argv[2], 'utf8').split('\n'))]
  .filter((w) => /^[a-z]{4,}$/.test(w) && !known.has(w) && keys.has(key(w)))
  .join(' ')
fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n')
