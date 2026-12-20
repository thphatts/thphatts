import { readFile } from 'node:fs/promises'
import subsetFont from 'subset-font'
import * as icons from 'simple-icons'

export const themes = {
  light: {
    bg: '#FBF3EC', border: '#EAD3CC', ink: '#1E0B0C', muted: '#7A5E5A',
    q: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10']
  },
  dark: {
    bg: '#140A0B', border: '#2E1A1C', ink: '#FBF3EC', muted: '#A98F8B',
    q: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E']
  }
}

export const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')

const paths = new Map(Object.values(icons).map(icon => [icon.slug, icon.path]))
const outlines = {
  java: 'M4 10h13v4q0 5-6 5h-1q-6 0-6-5zM17 11h2a3 3 0 0 1-3 5M2 22h18M9 7c-3-3 3-3 1-6M13 8c-2-2 3-3 2-5',
  aws: 'M5 15a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 2 8zM3 18q8 6 17 0m-3 0h4l-1 4',
  linkedin: 'M2 2h20v20H2zM7 10v7M7 6v.6M11 10v7m0-4a3 3 0 0 1 6 0v4',
  location: 'M5 4h3V2h8v2h3v11h-3v3h-2v3h-4v-3H8v-3H5zM10 8h4v4h-4z',
  fallback: 'M3 3h18v18H3zM10 8l-4 4 4 4m4-8 4 4-4 4'
}

const fonts = new Map()
async function fontCSS(text) {
  const chars = [...new Set(text)].sort().join('')
  if (fonts.has(chars)) return fonts.get(chars)
  let css = ''
  const sets = ['latin']
  if (/[^\x00-\xff]/.test(chars)) sets.push('latin-ext', 'vietnamese', 'greek', 'cyrillic')
  for (const set of sets) {
    const file = `@fontsource/jetbrains-mono/files/jetbrains-mono-${set}-600-normal.woff2`
    const buffer = await readFile(new URL(import.meta.resolve(file)))
    const font = await subsetFont(buffer, chars, { targetFormat: 'woff2', keepFeatures: [] })
    css += `@font-face{font-family:JB-${set};src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}\n`
  }
  css += `text{font-family:${sets.map(s => 'JB-' + s).join(',')},monospace;font-variant-ligatures:none}`
  fonts.set(chars, css)
  return css
}

// Every element's unanimated attributes describe the final frame. The last
// stagger starts by 2.4s, leaving more than seven seconds at rest per cycle.
const motion = `
@keyframes pop{0%,100%{opacity:0;transform:scale(.25)}2.5%,79%{opacity:1;transform:scale(1)}83%{opacity:0;transform:scale(.25)}}
@keyframes enter{0%,100%{opacity:0;transform:translateY(6px)}3%,79%{opacity:1;transform:none}83%{opacity:0}}
@keyframes flip{0%,100%{opacity:0;transform:perspective(500px) rotateY(90deg)}5%,79%{opacity:1;transform:none}83%{opacity:0}}
@keyframes drop{0%,100%{opacity:0;transform:translateY(-42px)}2%,79%{opacity:1;transform:none}83%{opacity:0}}
@keyframes draw{0%,100%{transform:scaleY(0)}3%,79%{transform:scaleY(1)}83%{transform:scaleY(0)}}
@keyframes glow{0%,100%{opacity:0}3%,79%{opacity:1}83%{opacity:0}}
@keyframes shine{0%,9%,100%{opacity:0}13%{opacity:.64}17%{opacity:0}}
@keyframes noise{0%,3%{opacity:1}10%,88%{opacity:0}98%,100%{opacity:1}}
.flash,.noise{opacity:0}
@media (prefers-reduced-motion:no-preference){
  [style]{animation:var(--a) 12s ease-in-out var(--d) infinite both;transform-box:fill-box;transform-origin:center}
  .branch{transform-origin:top}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`
const timing = (kind, ms) => kind ? ` style="--a:${kind};--d:${Math.round(ms)}ms"` : ''

export class Card {
  constructor(theme, width, height, alt) {
    Object.assign(this, themes[theme], { theme, width, height, alt })
    this.red = this.q[4]
    this.body = ''
    this.chars = ''
  }
  group(kind, delay, draw, cls = '') {
    this.body += `<g class="${cls}"${timing(kind, delay)}>`
    draw()
    this.body += '</g>\n'
  }
  rect(x, y, w, h, color, radius = 3, extra = '') {
    this.body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}"${extra}/>`
  }
  pixel(x, y, size, color, delay, kind = 'pop', extra = '') {
    this.rect(x, y, size, size, color, Math.max(1, Math.round(size / 6)), timing(kind, delay) + extra)
  }
  text(x, y, str, size, color = this.ink, align = 'start', maxWidth = Infinity) {
    this.chars += str
    const fit = Math.min(size, Math.floor(maxWidth / (0.61 * [...String(str)].length)))
    this.body += `<text x="${x}" y="${y}" fill="${color}" font-size="${fit}" text-anchor="${align}">${esc(str)}</text>`
  }
  icon(name, x, y, size, color = this.ink) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = paths.get(slug === 'email' ? 'gmail' : slug)
    const d = path ? `fill="${color}" d="${path}"` :
      `fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="${outlines[slug] ?? outlines.fallback}"`
    this.body += `<path transform="translate(${x} ${y}) scale(${size / 24})" ${d}/>`
  }
  heading(label, sample = false) {
    this.group('enter', 0, () => {
      this.text(36, 57, '>', 31, this.q[3])
      this.text(70, 57, label, 30)
    })
    if (sample) this.text(this.width - 36, 56, 'Sample data', 19, this.muted, 'end')
  }
  async svg() {
    const { width: w, height: h } = this
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>${esc(this.alt)}</title>
<style>
${await fontCSS(this.chars)}
${motion}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="20" fill="${this.bg}" stroke="${this.border}" stroke-width="2"/>
${this.body}
</svg>\n`
  }
}
