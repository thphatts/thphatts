import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import sharp from 'sharp'
import { collect } from './fetch.mjs'
import { activity, shares, streaks } from './activity.mjs'
import config from './config.json' with { type: 'json' }

test('collect follows both cursors, counts stars once and omits fork language bytes', async () => {
  const days = [{ date: '2025-01-01', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' }]
  const connection = (name, size, endCursor) => ({
    edges: [{ size, node: { name } }],
    pageInfo: { hasNextPage: Boolean(endCursor), endCursor }
  })
  const calls = []
  const data = await collect('test', async (_, { cursor }) => {
    calls.push(cursor)
    if (cursor === 'languages') return { repository: { languages: connection('Go', 12) } }
    if (cursor === 'repos') return { user: { repositories: {
      pageInfo: { hasNextPage: false },
      nodes: [{ stargazerCount: 5, isFork: true, languages: connection('Rust', 10) },
        { stargazerCount: 0, languages: connection('Go', 4) }]
    } } }
    return { user: {
      followers: { totalCount: 7 },
      contributionsCollection: {
        totalCommitContributions: 1, totalIssueContributions: 1, totalPullRequestContributions: 0,
        contributionCalendar: { weeks: [{ contributionDays: days }], totalContributions: 2 }
      },
      repositories: {
        totalCount: 3, pageInfo: { hasNextPage: true, endCursor: 'repos' },
        nodes: [{ name: 'one', stargazerCount: 3, languages: connection('Java', 21, 'languages') }]
      }
    } }
  })
  assert.deepEqual(calls, [null, 'languages', 'repos'])
  assert.deepEqual(data, { username: 'test', stars: 8, followers: 7, commits: 1, issues: 1,
    prs: 0, total: 2, days, repos: 3, languages: { Java: 21, Go: 16 } })
})

test('language rounding allocates exactly one hundred cells, with at most five legend entries', () => {
  assert.deepEqual(shares({}), [])
  assert.deepEqual(shares({ A: 1, B: 1, C: 1 }).map(s => s.count), [34, 33, 33])
  const rows = shares({ A: 33, B: 24, C: 10, D: 9, E: 7, F: 6, G: 4 })
  assert.equal(rows.reduce((sum, row) => sum + row.count, 0), 100)
  assert.equal(rows.length, 5)
  assert.equal(rows.at(-1).name, 'Other')
})

test('streaks handle gaps, the unfinished day, and an empty calendar', () => {
  const runs = counts => streaks(counts.map(contributionCount => ({ contributionCount })))
  assert.deepEqual(runs([]), { longest: [], current: [] })
  assert.equal(runs([0, 0]).longest.length, 0)
  assert.equal(runs([3, 1, 0, 1, 0]).current.length, 1)
  assert.equal(runs([3, 1, 0, 1, 0]).longest.length, 2)
  assert.equal(runs([3, 1, 0, 0]).current.length, 0)
  assert.equal(runs([3, 1, 1]).longest.length, 3)
})

test('README contains both themes, layout widths, alt text and all configured links', async () => {
  const readme = await readFile('README.md', 'utf8')
  const count = re => [...readme.matchAll(re)].length
  assert.equal(count(/<picture>/g), 16)
  assert.equal(count(/prefers-color-scheme: dark/g), 16)
  assert.equal(count(/prefers-color-scheme: light/g), 16)
  assert.equal(count(/<img [^>]+ alt="[^"]+"/g), 16)
  assert.deepEqual([100, 49, 23].map(w => count(new RegExp(`width="${w}%"`, 'g'))), [6, 6, 4])
  for (const url of [...config.projects.map(p => p.link), ...Object.values(config.links)]) {
    if (url) assert.ok(readme.includes(`<a href="${url.replaceAll('&', '&amp;')}"><picture>`), url)
  }
})

test('all SVGs decode, have self-contained animation and fonts, and label sample data', async () => {
  const data = await activity(config.username)
  const readme = await readFile('README.md', 'utf8')
  const files = (await readdir('profile/cards')).filter(f => f.endsWith('.svg'))
  assert.equal(files.length, 32)
  for (const file of files) {
    const path = 'profile/cards/' + file
    assert.ok(readme.includes(`srcset="${path}"`), path)
    const svg = await readFile(path, 'utf8')
    const { info } = await sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true })
    assert.ok(info.width > 0 && info.height > 0, path)
    assert.doesNotMatch(svg, /<(?:script|a|image|foreignObject)\b|:hover|url\((?!data:)/i)
    assert.match(svg, /data:font\/woff2;base64,d09GMg/)
    assert.match(svg, /@keyframes/)
    assert.match(svg, /12s .* infinite/)
    assert.match(svg, /prefers-reduced-motion:reduce/)
    assert.equal(svg.includes('Sample data'), Boolean(data.sample && /^(stats|streak|languages)-/.test(file)), file)
    if (file.startsWith('languages-') && shares(data.languages).length) {
      assert.equal([...svg.matchAll(/width="22" height="22"/g)].length, 100)
    }
    if (file.startsWith('header-')) {
      assert.equal([...svg.matchAll(/width="8" height="8"/g)].length, 1600)
    }
  }
})
