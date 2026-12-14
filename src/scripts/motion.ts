const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const fine = matchMedia('(hover: hover) and (pointer: fine)')

export function paused() {
  return reduced.matches
}

export function onMotionChange(update: () => void) {
  reduced.addEventListener('change', update)
  fine.addEventListener('change', update)
}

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
    if (!visible || document.hidden || paused() || element.closest('[inert]')) return
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(element)
  onMotionChange(sync)
  const scene = element.closest('.scene')
  if (scene) new MutationObserver(sync).observe(scene,{attributeFilter:['inert']})
  document.addEventListener('visibilitychange', sync)
}
