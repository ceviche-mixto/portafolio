import { animate, fine, onMotionChange, paused } from './motion'

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const symbols = '@%#*+=-:. '
const ink = ['#152057', '#1e2d96', '#253bd6', '#2d53ff', '#307cff', '#129afc',
  '#04c6fa', '#00f0ff', '#6bfaff', '#c3ffff']

// Proyecta esferas a lo largo de un trébol. Solo se guarda la superficie más cercana por celda.
function project(cols: number, rows: number) {
  const size = Math.min(cols / 7.1, rows / 7.3)
  const radius = size * 0.62
  const cells = new Map<number, { x: number, y: number, depth: number, light: number, phase: number, tile: number }>()
  for (let i = 0; i < 420; i++) {
    const t = i * Math.PI / 210
    const u = Math.sin(t) + 2 * Math.sin(2 * t)
    const v = Math.cos(t) - 2 * Math.cos(2 * t)
    const z = -Math.sin(3 * t)
    const cx = cols / 2 + size * (0.93 * u + 0.36 * v - 0.34)
    const cy = rows / 2 + size * (0.36 * u - 0.93 * v - 0.125 + 0.18 * z)
    for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
        const nx = (x - cx) / radius
        const ny = (y - cy) / radius
        const r2 = nx * nx + ny * ny
        if (r2 > 1 || x < 0 || x >= cols || y < 0 || y >= rows) continue
        const nz = Math.sqrt(1 - r2)
        const depth = z + nz * 0.62
        const key = x + cols * y
        const old = cells.get(key)
        if (old && depth <= old.depth) continue
        const light = 0.37 + depth * 0.13 - nx * 0.22 - ny * 0.41 + nz * 0.19
          + Math.pow(1 - nz, 3) * 0.42
        cells.set(key, { x, y, depth, light, phase: t * 6 + ny * 2, tile: -1 })
      }
    }
  }
  return Array.from(cells.values())
}

export function ascii(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const atlas = document.createElement('canvas')
  const tiles = atlas.getContext('2d')!
  let cells: ReturnType<typeof project> = []
  let step = 0
  let batch = 0
  let x = 0, y = 0, tx = 0, ty = 0

  function paint(time: number, start: number, stride: number) {
    for (let i = start; i < cells.length; i += stride) {
      const cell = cells[i]
      const { x, y, phase } = cell
      const threshold = bayer[(x & 3) + 4 * (y & 3)] / 16
      const noise = Math.sin(phase + time * 1.5) * 0.09 + Math.sin(0.23 * x + 0.17 * y - time) * 0.055
      const light = cell.light + noise + (threshold - 0.5) * 0.24
      const color = Math.min(9, Math.max(0, Math.floor(light * 9)))
      const glyph = Math.min(8, Math.max(0, Math.floor(7.6 - light * 8 + threshold * 2)))
      const tile = color * 10 + glyph
      if (cell.tile === tile) continue
      cell.tile = tile
      ctx.clearRect(x * step, y * step, step, step)
      ctx.drawImage(atlas, glyph * step, color * step, step, step, x * step, y * step, step, step)
    }
  }

  function resize() {
    const ratio = matchMedia('(pointer: coarse)').matches ? 1 : Math.min(devicePixelRatio, 1.5)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    step = Math.max(4, Math.round(canvas.width / 100), Math.round(4 * ratio))
    atlas.width = atlas.height = step * 10
    tiles.font = 'bold ' + step + 'px monospace'
    tiles.textAlign = 'center'
    tiles.textBaseline = 'middle'
    ink.forEach((color, row) => {
      tiles.fillStyle = color
      for (let i = 0; i < symbols.length; i++) {
        tiles.fillText(symbols[i], (i + 0.5) * step, (row + 0.53) * step)
      }
    })
    cells = project(Math.floor(canvas.width / step), Math.floor(canvas.height / step))
    paint(0, 0, 1)
  }

  new ResizeObserver(resize).observe(canvas)
  const hero = canvas.closest('section')!
  hero.addEventListener('pointermove', e => {
    if (!fine.matches || paused()) return
    const rect = hero.getBoundingClientRect()
    tx = ((e.clientX - rect.left) / rect.width - 0.5) * 38
    ty = ((e.clientY - rect.top) / rect.height - 0.5) * 32
  })
  hero.addEventListener('pointerleave', () => { tx = ty = 0 })
  onMotionChange(() => {
    if (paused()) {
      tx = ty = x = y = 0
      canvas.style.transform = ''
      paint(0, 0, 1)
    }
  })
  animate(canvas, time => {
    x += (tx - x) * 0.08
    y += (ty - y) * 0.08
    canvas.style.transform = `translate3d(${x}px,${y + Math.sin(time) * 6}px,0) rotate(${x * 0.25 + Math.sin(time * 0.5) * 3}deg)`
    // Actualización escalonada de la trama para no redibujar miles de caracteres por cuadro.
    paint(time, batch++ % 12, 12)
  })
}
