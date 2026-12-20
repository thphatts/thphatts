import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const query = `
  query Profile($login: String!, $cursor: String, $first: Boolean!) {
    user(login: $login) {
      followers @include(if: $first) { totalCount }
      contributionsCollection @include(if: $first) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      repositories(first: 50, after: $cursor, privacy: PUBLIC, ownerAffiliations: OWNER) {
        totalCount
        pageInfo { endCursor hasNextPage }
        nodes {
          name isFork stargazerCount
          languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            edges { size node { name } }
          }
        }
      }
    }
  }`

async function graphql(token, query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000)
  })
  if (!response.ok) throw Error(`GitHub returned HTTP ${response.status}`)
  const { data, errors } = await response.json()
  if (errors?.length) throw Error(errors.map(e => e.message).join('\n'))
  return data
}

export async function collect(login, request) {
  const profile = { username: login, stars: 0, languages: {} }
  let cursor = null
  do {
    const { user } = await request(query, { login, cursor, first: cursor === null })
    if (!user) throw Error(`GitHub user not found: ${login}`)
    if (!cursor) {
      const c = user.contributionsCollection
      Object.assign(profile, {
        followers: user.followers.totalCount,
        commits: c.totalCommitContributions,
        prs: c.totalPullRequestContributions,
        issues: c.totalIssueContributions,
        repos: user.repositories.totalCount,
        total: c.contributionCalendar.totalContributions,
        days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
      })
    }
    for (const repo of user.repositories.nodes) {
      profile.stars += repo.stargazerCount
      if (repo.isFork) continue
      let languages = repo.languages
      while (languages) {
        for (const { node, size } of languages.edges) {
          profile.languages[node.name] = (profile.languages[node.name] ?? 0) + size
        }
        if (!languages.pageInfo.hasNextPage) break
        const { repository } = await request(`
          query More($login:String!, $name:String!, $cursor:String!) {
            repository(owner:$login, name:$name) {
              languages(first:100, after:$cursor, orderBy:{field:SIZE,direction:DESC}) {
                pageInfo { hasNextPage endCursor }
                edges { size node { name } }
              }
            }
          }`, { login, name: repo.name, cursor: languages.pageInfo.endCursor })
        languages = repository.languages
      }
    }
    const page = user.repositories.pageInfo
    cursor = page.hasNextPage ? page.endCursor : null
  } while (cursor)
  return profile
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = process.env.GITHUB_TOKEN
  if (!token) {
    console.log('No GITHUB_TOKEN. Skipping fetch. Render will use cached or labeled sample data.')
  } else {
    const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)))
    const data = await collect(username, (q, v) => graphql(token, q, v))
    const dir = new URL('data/', import.meta.url)
    await mkdir(dir, { recursive: true })
    await writeFile(new URL('github.json', dir), JSON.stringify(data, null, 2) + '\n')
    console.log(`Saved public activity for @${username}`)
  }
}
