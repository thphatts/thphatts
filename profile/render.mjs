import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { Card, esc, themes } from './svg.mjs'
import { portrait, header } from './portrait.mjs'
import { activity } from './activity.mjs'
import { stats, languages, calendar } from './charts.mjs'

const local = file => new URL(file, import.meta.url)
const config = JSON.parse(await readFile(local('config.json')))
const data = await activity(config.username)
const pixels = await portrait(config.photo)
const { username, name, role, location, about, stack, projects, links } = config
if (!stack.length || stack.length > 16) throw Error('Choose 1-16 tools')
await mkdir(local('cards/'), { recursive: true })

function log(c) {
  c.heading('git log --graph')
  about.forEach(({ message, date }, i) => {
    const y = 116 + i * 57
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7)
    if (i) c.group('draw', 200 + (i - 1) * 400, () => {
      c.rect(45, y - 57, 4, 57, c.q[2], 0)
    }, 'branch')
    c.pixel(37, y - 10, 20, i ? c.q[2] : c.q[3], 150 + i * 400)
    c.group('enter', 210 + i * 400, () => {
      c.text(82, y + 8, hash, 23, c.red)
      if (!i) c.text(206, y + 8, '(HEAD -> main)', 22, c.red)
      const x = i ? 206 : 414
      c.text(x, y + 8, message, 24, c.ink, 'start', 1060 - x)
      c.text(1242, y + 8, date, 22, c.muted, 'end', 162)
    })
  })
}

function tools(c) {
  c.heading('Tech stack')
  stack.forEach((tool, i) => {
    const x = 36 + (i % 8) * 153, y = 88 + Math.floor(i / 8) * 153
    c.group('flip', 90 + i * 111, () => {
      c.rect(x, y, 137, 137, c.q[0], 12)
      c.icon(tool, x + 41, y + 21, 55, c.red)
      c.text(x + 69, y + 112, tool, 20, c.ink, 'middle', 123)
    })
  })
}

function projectHeading(c) {
  c.heading('Selected projects')
  for (let i = 0; i < 16; i++) {
    c.pixel(898 + i * 22, 34, 16, c.q[Math.floor(i / 4) + 1], i * 90)
  }
}

function project(c, p, index) {
  const delay = index % 2 * 190
  c.group('enter', delay, () => {
    c.text(36, 59, p.name, 30, c.ink, 'start', 500)
    // A stepped, square-built external link arrow.
    for (let i = 0; i < 5; i++) {
      c.rect(589 - i * 6, 34 + i * 6, 6, 6, c.red, 0)
      if (i && i < 4) {
        c.rect(589 - i * 6, 34, 6, 6, c.red, 0)
        c.rect(589, 34 + i * 6, 6, 6, c.red, 0)
      }
    }
  })
  const lines = ['']
  for (const word of p.description.split(/\s+/)) {
    if (lines.at(-1) && lines.at(-1).length + word.length >= 41) lines.push('')
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim()
  }
  const spacing = Math.min(33, 96 / lines.length)
  lines.forEach((line, i) => {
    c.group('enter', delay + 220 + i * 110, () => {
      c.text(36, 110 + i * spacing, line, Math.min(22, spacing * .8), c.muted, 'start', 558)
    })
  })
  const length = p.language.length + p.tags.join('').length
  const size = Math.min(19, Math.floor((520 - p.tags.length * 34) / (.61 * length)))
  c.pixel(36, 217, 16, p.language === 'Java' ? c.q[3] : c.q[2], delay + 420)
  c.group('enter', delay + 510, () => c.text(64, 232, p.language, size))
  let x = 86 + p.language.length * size * .6
  p.tags.forEach((tag, i) => {
    const width = Math.ceil(tag.length * size * .6) + 23
    c.group('pop', delay + 700 + i * 180, () => {
      c.rect(x, 206, width, 38, c.q[0], 6)
      c.text(x + width / 2, 232, tag, size, c.red, 'middle')
    })
    x += width + 10
  })
}

function button(c, label, i, url) {
  const color = url ? c.red : c.muted
  const x = Math.round((296 - (label.length * 14.4 + 52)) / 2)
  c.group('flip', i * 180, () => c.icon(label, x, 30, 36, color))
  c.group('enter', 260 + i * 180, () => c.text(x + 52, 57, label, 24, url ? c.ink : c.muted))
}

function footer(c) {
  c.heading('git push origin main')
  for (let i = 0; i < 24; i++) {
    c.pixel(487 + i * 18, 37, 14, c.q[0], 0, null)
    c.pixel(487 + i * 18, 37, 14, c.q[1 + Math.floor(i / 6)], 250 + i * 63)
  }
  c.group('enter', 1950, () => c.text(1243, 54, 'Everything up-to-date', 23, c.red, 'end'))
}

const rows = []
function add(id, width, height, alt, draw, link = '') {
  const percent = width === 1280 ? 100 : width === 630 ? 49 : 23
  if (!rows.length || rows.at(-1).length === Math.floor(100 / rows.at(-1)[0].percent)
      || rows.at(-1)[0].percent !== percent) rows.push([])
  rows.at(-1).push({ id, width, height, alt, draw, link, percent })
}

const sample = data.sample ? ' (Sample data)' : ''
add('header', 1280, 420, `${name} — ${role} · ${location || '@' + username}`, c => header(c, config, pixels))
add('about', 1280, 110 + about.length * 57, about.map(a => a.message + ' (' + a.date + ')').join(' · '), log)
add('stack', 1280, 108 + Math.ceil(stack.length / 8) * 153, 'Tech stack — ' + stack.join(', '), tools)
add('stats', 630, 384, 'GitHub stats' + sample, c => stats(c, data))
add('languages', 630, 384, 'Languages' + sample, c => languages(c, data))
add('streak', 1280, 328, 'Contribution streak' + sample, c => calendar(c, data))
add('projects', 1280, 90, 'Selected projects', projectHeading)
projects.forEach((p, i) => add(`project-${i + 1}`, 630, 277,
  `${p.name} — ${p.description} ${p.language}, ${p.tags.join(', ')}`, c => project(c, p, i), p.link))
Object.entries(links).forEach(([label, url], i) => add(`link-${label.toLowerCase()}`, 296, 96,
  url ? label : label + ' (not configured)', c => button(c, label, i, url), url))
add('footer', 1280, 90, 'git push origin main — Everything up-to-date', footer)

const generated = new Set()
async function render(item) {
  const { id, width, height, draw, link, percent } = item
  const base = `profile/cards/${id}`
  for (const theme of Object.keys(themes)) {
    const c = new Card(theme, width, height, item.alt)
    draw(c)
    item.caption = c.alt
    const file = `${id}-${theme}.svg`
    await writeFile(local(`cards/${file}`), await c.svg())
    generated.add(file)
  }
  const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="${base}-light.svg"><img src="${base}-light.svg" width="${percent}%" alt="${esc(item.caption)}"></picture>`
  return link ? `<a href="${esc(link)}">${picture}</a>` : picture
}

let readme = '<!-- Generated by npm run render. Edit profile/config.json. -->\n'
for (const row of rows) {
  const pictures = []
  for (const card of row) pictures.push(await render(card))
  readme += `\n<p align="center">\n${pictures.join('\n')}\n</p>\n`
}
await writeFile(local('../README.md'), readme)

// A renamed social link leaves two files behind. Only prune generated link cards.
for (const file of await readdir(local('cards/'))) {
  if (/^link-[a-z0-9-]+-(light|dark)\.svg$/.test(file) && !generated.has(file)) {
    await unlink(local(`cards/${file}`))
  }
}
console.log(`Rendered ${generated.size} SVGs and README.md (${data.sample ? 'sample data' : username}).`)
