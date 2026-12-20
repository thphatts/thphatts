import { shares, streaks } from './activity.mjs'

const number = n => n.toLocaleString('en-US')
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']
const format = (date, options) => new Date(date).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })

function range(days) {
  if (!days.length) return 'No active days'
  const start = days[0].date, end = days.at(-1).date
  const short = { month: 'short', day: 'numeric' }
  const full = { ...short, year: 'numeric' }
  if (start === end) return format(end, full)
  return format(start, start.slice(0, 4) === end.slice(0, 4) ? short : full) + ' - ' + format(end, full)
}

export function stats(c, data) {
  const bars = [
    ['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues],
    ['Stars', data.stars], ['Repos', data.repos]
  ]
  c.heading('GitHub stats', data.sample)
  c.alt += ' — ' + bars.map(([key, n]) => `${key} ${number(n)}`).join(', ')
  const max = Math.max(1, ...bars.map(([, n]) => n))
  bars.forEach(([label, n], i) => {
    const x = 91 + i * 112
    const height = Math.ceil(10 * (Math.log1p(n) / Math.log1p(max)))
    for (let y = 0; y < height; y++) {
      for (let j = 0; j < 4; j++) {
        c.pixel(x - 38 + 20 * j, 291 - y * 20, 17, c.q[1 + Math.floor(3 * (y + 1) / height)],
          160 + i * 165 + y * 85 + j * 33, 'drop')
      }
    }
    c.group('enter', 310 + i * 165 + height * 85, () => {
      c.text(x, 296 - height * 20, number(n), 27, c.ink, 'middle', 105)
    })
    c.group('enter', i * 85, () => c.text(x, 347, label, 22, c.muted, 'middle'))
  })
}

export function languages(c, data) {
  c.heading('Languages', data.sample)
  const rows = shares(data.languages)
  if (!rows.length) {
    c.group('enter', 320, () => c.text(315, 220, 'No public code yet', 25, c.muted, 'middle'))
    c.alt += ' — No public code yet'
    return
  }
  const colors = [c.q[3], c.q[4], c.q[2], c.q[1], c.muted]
  let pixel = 0
  rows.forEach(({ name, count }, i) => {
    c.alt += `, ${name} ${count}%`
    const y = 223 + (i - (rows.length - 1) / 2) * 51
    c.group('enter', 150 + i * 190, () => {
      c.rect(316, y - 16, 18, 18, colors[i])
      c.text(349, y, name, 22, c.ink, 'start', 178)
      c.text(594, y, count + '%', 23, c.muted, 'end')
    })
    for (let j = 0; j < count; j++, pixel++) {
      c.pixel(36 + pixel % 10 * 25, 97 + Math.floor(pixel / 10) * 25, 22, colors[i], 130 + pixel * 18)
    }
  })
}

export function calendar(c, data) {
  const { days, total } = data
  const { current, longest } = streaks(days)
  c.heading('Contribution streak', data.sample)
  const offset = new Date(days[0].date).getUTCDay()
  const columns = Math.ceil((days.length + offset) / 7)
  const first = days.indexOf(longest[0])
  let previousMonth = -4
  days.forEach((day, i) => {
    const column = Math.floor((i + offset) / 7)
    const row = (i + offset) % 7
    const x = 36 + column * 15, y = 126 + row * 15
    if (day.date.endsWith('-01') && column > previousMonth + 3 && column < columns - 2) {
      c.text(x, 109, format(day.date, { month: 'short' }), 17, c.muted)
      previousMonth = column
    }
    const level = day.contributionLevel ? levels.indexOf(day.contributionLevel) : Math.min(4, day.contributionCount)
    c.pixel(x, y, 13, c.q[level], 100 + 1030 * i / days.length)
    if (first >= 0 && i >= first && i < first + longest.length) {
      c.pixel(x, y, 13, c.red, 1450 + 920 * (i - first) / longest.length, 'glow',
        ` stroke="${c.ink}" stroke-width="1.6"`)
    }
  })
  c.group('enter', 1390, () => {
    c.rect(36, 262, 15, 15, c.red, 3, ` stroke="${c.ink}" stroke-width="2"`)
    c.text(65, 277, 'Longest streak', 19, c.muted)
    c.text(625, 277, 'Less', 18, c.muted, 'end')
    c.q.forEach((fill, i) => c.rect(639 + i * 21, 262, 16, 16, fill))
    c.text(757, 277, 'More', 18, c.muted)
  })

  c.rect(867, 84, 2, 203, c.border, 0)
  const metrics = [['contributions', total, days], ['current streak', current.length, current],
    ['longest streak', longest.length, longest]]
  metrics.forEach(([label, n, span], i) => {
    const y = 102 + i * 78
    const value = number(n) + (i === 0 ? '' : n === 1 ? ' day' : ' days')
    c.alt += `, ${value} ${label} (${range(span)})`
    c.group('enter', 440 + i * 545, () => {
      c.text(904, y, label, 21, c.ink)
      c.text(1243, y, value, 25, c.red, 'end', 154)
      c.text(904, y + 29, range(span), 19, c.muted)
    })
  })
}
