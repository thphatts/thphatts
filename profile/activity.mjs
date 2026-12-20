import { readFile } from 'node:fs/promises'

export async function activity(username) {
  try {
    const cached = JSON.parse(await readFile(new URL('data/github.json', import.meta.url)))
    if (cached.username === username) return cached
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  // Fixed fixture keeps offline renders reproducible. Never save it to the API cache.
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
    const noise = Math.abs(Math.sin(541 * i + 3) * 7181) % 1
    const active = (i >= 194 && i <= 214) || i >= 358
    const contributionCount = Math.max(active ? 1 : 0, Math.floor(noise * 10 - 3))
    return { date, contributionCount }
  })
  return {
    sample: true, days, total: days.reduce((n, d) => n + d.contributionCount, 0),
    commits: 487, prs: 42, issues: 16, stars: 26, repos: 12,
    languages: { Java: 42, TypeScript: 23, Go: 18, JavaScript: 12, Shell: 5 }
  }
}

// Treat today as still open. A blank yesterday and today break the streak.
export function streaks(days) {
  let run = [], longest = []
  days.forEach((day, i) => {
    if (day.contributionCount) {
      run.push(day)
      if (run.length > longest.length) longest = run
    } else if (i < days.length - 1) {
      run = []
    }
  })
  return { current: run, longest }
}

// Allocate the remaining pixels by largest fractional remainder.
export function shares(languages) {
  const entries = Object.entries(languages).filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'))
  if (entries.length > 5) {
    const rest = entries.splice(4)
    entries.push(['Other', rest.reduce((n, [, size]) => n + size, 0)])
  }
  const sum = entries.reduce((n, [, size]) => n + size, 0)
  const rows = entries.map(([name, n]) => {
    const exact = n * 100 / sum
    return { name, count: Math.floor(exact), fraction: exact % 1 }
  })
  const spare = 100 - rows.reduce((n, r) => n + r.count, 0)
  rows.slice().sort((a, b) => b.fraction - a.fraction).slice(0, spare)
    .forEach(row => row.count++)
  return rows.filter(row => row.count)
}
