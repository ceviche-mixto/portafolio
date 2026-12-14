const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const control = document.querySelector<HTMLButtonElement>('[data-motion]')!
export const fine = matchMedia('(hover: hover) and (pointer: fine)')
const change = new EventTarget()

export function paused() {
  return reduced.matches || control.getAttribute('aria-pressed') === 'true'
}

export function onMotionChange(update: () => void) {
  change.addEventListener('change', update)
}

function update() {
  control.hidden = reduced.matches
  change.dispatchEvent(new Event('change'))
}

control.addEventListener('click', () => {
  control.setAttribute('aria-pressed', String(!paused()))
  update()
})
reduced.addEventListener('change', update)
fine.addEventListener('change', update)
update()

// El tiempo local se detiene al salir de pantalla o al ocultar la pestaña.
export function animate(element: Element, draw: (seconds: number) => void) {
  let visible = false
  let frame = 0
  let previous = 0
  let seconds = 0
  function tick(now: number) {
    seconds += Math.min(48, now - previous) / 1000
    previous = now
    draw(seconds)
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden || paused()) return
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(element)
  onMotionChange(sync)
  document.addEventListener('visibilitychange', sync)
}
