import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

async function preview() {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8')
  const panels = ['light', 'dark'].map(theme => {
    const cards = readme.replaceAll(/<source [^>]*>/g, '').replaceAll('-light.svg', `-${theme}.svg`)
    return `<section id="${theme}"><article><h2>${theme}</h2>${cards}</article></section>`
  })
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GitHub profile preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f6f8fa;color:#1f2328;font:16px system-ui}
nav{display:flex;align-items:center;justify-content:center;gap:20px;padding:14px;flex-wrap:wrap}
nav a{color:#0969da}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,900px),1fr))}
section{background:white;padding:32px 12px;min-width:0}
#dark{background:#0d1117;color:#f0f6fc}
article{max-width:832px;margin:auto}
h2{font:600 14px monospace;text-transform:capitalize;margin:0 0 20px}
p{margin:0 0 16px;line-height:0;font-size:clamp(8px,2vw,16px)}
img{max-width:100%;height:auto;vertical-align:top}
a:focus-visible img{outline:3px solid #0969da}
</style>
<nav><strong>README preview</strong><a href="#light">Light</a><a href="#dark">Dark</a></nav>
<main>${panels.join('')}</main></html>`
}

const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (path === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(await preview())
    } else if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(path)) {
      res.setHeader('Content-Type', 'image/svg+xml')
      res.end(await readFile(new URL('..' + path, import.meta.url)))
    } else {
      res.writeHead(404).end()
    }
  } catch (err) {
    console.error(err)
    res.writeHead(500).end()
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
