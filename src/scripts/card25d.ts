import { fine, onMotionChange, paused } from './motion'

for (const card of document.querySelectorAll<HTMLElement>('[data-tilt]')) {
  let frame = 0
  let x = 0, y = 0, tx = 0, ty = 0
  let rect: DOMRect | undefined
  let scroll = 0
  function render() {
    x += (tx - x) * 0.14
    y += (ty - y) * 0.14
    card.style.transform = `rotateX(${-y * 3}deg) rotateY(${x * 3}deg)`
    card.style.setProperty('--x', (x + 1) * 50 + '%')
    card.style.setProperty('--y', (y + 1) * 50 + '%')
    frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(render) : 0
    if (!frame && !rect) card.style.transform = ''
  }
  card.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !fine.matches || paused() || card.matches(':focus-visible')) return
    if (!rect) {
      rect = card.getBoundingClientRect()
      scroll = window.scrollY
    }
    tx = (e.clientX - rect.left) / rect.width * 2 - 1
    ty = (e.clientY - rect.top + window.scrollY - scroll) / rect.height * 2 - 1
    if (!frame) frame = requestAnimationFrame(render)
  })
  card.addEventListener('pointerleave', () => {
    rect = undefined
    tx = ty = 0
    if (!frame && (x || y)) frame = requestAnimationFrame(render)
  })
  function reset() {
    cancelAnimationFrame(frame)
    rect = undefined
    frame = tx = ty = x = y = 0
    card.style.transform = ''
    card.style.removeProperty('--x')
    card.style.removeProperty('--y')
  }
  card.addEventListener('focus', reset)
  onMotionChange(reset)
}
