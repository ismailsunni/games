import { useEffect, useRef } from 'react'

// Finished games per game, kept in this browser: { daily: { [date]: score }, practice: [score, …] }.
// A score of null means the game was lost.
const key = (id) => `${id}-stats`
export function loadStats(id) {
  try { return { daily: {}, practice: [], ...JSON.parse(localStorage.getItem(key(id))) } } catch { return { daily: {}, practice: [] } }
}
function record(id, date, score) {
  const s = loadStats(id)
  if (date) s.daily[date] = score
  else s.practice.push(score)
  try { localStorage.setItem(key(id), JSON.stringify(s)) } catch { /* storage unavailable */ }
}

// Records the game once, when `over` turns true (a game that was already over when loaded isn't counted again).
export function useRecord(id, date, over, score) {
  const done = useRef(over)
  useEffect(() => {
    if (!over || done.current) return
    done.current = true
    record(id, date, score)
  }, [id, date, over, score])
}

export function streak(daily) {
  const d = new Date()
  if (!(d.toLocaleDateString('en-CA') in daily)) d.setDate(d.getDate() - 1)
  let n = 0
  for (; d.toLocaleDateString('en-CA') in daily; d.setDate(d.getDate() - 1)) n++
  return n
}
