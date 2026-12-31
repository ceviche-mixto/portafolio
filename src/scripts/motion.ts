const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const fine = matchMedia('(hover: hover) and (pointer: fine)')

const toggle = document.querySelector<HTMLButtonElement>('.motion')!
let manual = false
try { manual = !!sessionStorage.getItem('gl-pause') } catch {}

export function paused() {
  return reduced.matches || manual
}

function syncMotion() {
  document.documentElement.classList.toggle('still', paused())
  toggle.hidden = reduced.matches
  toggle.setAttribute('aria-pressed', String(manual))
}
syncMotion()
reduced.addEventListener('change', syncMotion)
toggle.addEventListener('click', () => {
  manual = !manual
  try {
    if (manual) sessionStorage.setItem('gl-pause','1')
    else sessionStorage.removeItem('gl-pause')
  } catch {}
  syncMotion()
  document.dispatchEvent(new Event('motionchange'))
})

// Una página guardada en la caché de «Atrás» no se entera de la pausa que se puso en otra.
window.addEventListener('pageshow',event=>{
  if (!event.persisted) return
  try { manual = !!sessionStorage.getItem('gl-pause') } catch {}
  syncMotion()
  document.dispatchEvent(new Event('motionchange'))
})

export function onMotionChange(update: () => void) {
  reduced.addEventListener('change', update)
  fine.addEventListener('change', update)
  document.addEventListener('motionchange', update)
}

// El tiempo local se detiene al salir de pantalla o al ocultar la pestaña, y no corre más de 48 ms por cuadro.
// lapse es lo que ha tardado de verdad el cuadro.
export function animate(element: Element, draw: (seconds: number, lapse: number) => void) {
  let visible = false
  let frame = 0
  let previous = 0
  let seconds = 0
  function tick(now: number) {
    // Mantener la última órbita debajo del muñeco. Al retirar la cortina
    // se reanuda el giro sin acumular los segundos de la transición.
    if (!document.documentElement.classList.contains('poof-active')) {
      // El primer cuadro puede llevar una marca anterior al arranque: el tiempo nunca retrocede.
      const lapse = Math.max(0, now - previous) / 1000
      seconds += Math.min(.048, lapse)
      draw(seconds, lapse)
    }
    previous = now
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
