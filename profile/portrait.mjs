import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

// Five-bit scanlines, top to bottom.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31], ' ':[0,0,0,0,0,0,0]
}

export async function portrait({ file, crop, outline }) {
  const photo = sharp(fileURLToPath(new URL(file, import.meta.url))).autoOrient()
  if (crop) photo.extract(crop)
  const luma = await photo.resize(40, 40).flatten({ background: '#fff' }).greyscale().normalise().raw().toBuffer()
  if (!outline) return luma
  const mask = Buffer.from(`<svg width="40" height="40" viewBox="0 0 ${crop.width} ${crop.height}" xmlns="http://www.w3.org/2000/svg"><path d="${outline}"/></svg>`)
  const alpha = await sharp(mask).extractChannel('alpha').raw().toBuffer()
  return Array.from(luma, (v, i) => alpha[i] > 150 ? v : null)
}

export function header(c, config, pixels) {
  // Both ramps run from the background toward the strongest contrast.
  // Shadows use the high end on paper, highlights use it on a dark card.
  const light = c.theme === 'light'
  const shades = light
    ? ['#F9C7BF','#F69B91','#EF625B','#E1141A','#B41015','#840B10','#5B080C']
    : ['#710F13','#981218','#C01319','#E1141A','#FF585B','#FF968D','#FFD0C8']
  pixels.forEach((value, i) => {
    const x = i % 40, y = Math.floor(i / 40)
    const tone = Math.floor(value * 7 / 256)
    const fill = value == null || (!config.photo.outline && value > 249)
      ? c.q[0] : shades[light ? 6 - tone : tone]
    c.pixel(36 + x * 9, 31 + y * 9, 8, fill, (x + y) * 16 + (i * 37) % 125)
  })

  const name = config.name.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('Đ', 'D')
  if (!/^[A-Z ]{1,8}$/.test(name)) throw Error('Use 1-8 letters for the pixel name')
  const cols = name.length * 6 - 1
  const pitch = Math.min(32, Math.floor(786 / cols))
  const rows = Math.max(7, Math.floor(224 / pitch))
  const offset = Math.floor((rows - 7) / 2)
  const startY = 153 - Math.floor(rows * pitch / 2)
  const startX = 454
  let seed = 37
  for (let x = 0; x < Math.floor(790 / pitch); x++) {
    for (let y = 0; y < rows; y++) {
      const px = startX + pitch * x, py = startY + pitch * y
      const size = pitch - Math.ceil(pitch / 8)
      const delay = 300 + 1250 * x / cols + y * 25
      seed = seed * 16807 % 2147483647
      c.pixel(px, py, size, c.q[0], 0, null)
      c.pixel(px, py, size, c.q[seed % 5], 0, 'noise', ' class="noise"')
      const bits = letters[name[Math.floor(x / 6)]]?.[y - offset]
      if (x % 6 < 5 && (bits & (16 >> (x % 6)))) {
        c.pixel(px, py, size, c.q[3], delay)
        c.pixel(px, py, size, '#FFF3EF', delay, 'shine', ' class="flash"')
      }
    }
  }
  c.group('enter', 1200, () => c.text(startX, 323, config.role, 34, c.ink, 'start', 786))
  c.group('enter', 1450, () => {
    const hasLocation = Boolean(config.location)
    c.icon(hasLocation ? 'location' : 'GitHub', startX, 348, 27, c.red)
    c.text(startX + 42, 371, config.location || '@' + config.username, 26, c.muted, 'start', 734)
  })
}
