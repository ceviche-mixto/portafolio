"use client"

import * as React from "react"
import { FINE_POINTER, matches, MOTION_OK } from "./media"
import { useMotionPaused } from "./motion-pause"

/**
 * viewBox 600 × 400. Masa alargada en horizontal: el mazo tapa el centro, así
 * que asoman las puntas y las gotas de arriba y abajo. Vecinos solapados para
 * que se fundan; las órbitas de las gotas las sueltan y las vuelven a unir.
 * Lóbulo: centro, radio, órbita (unidades), velocidad (rad/s), fase y fracción
 * del camino hacia el puntero (los grandes, menos).
 */
const VIEW = { w: 600, h: 400 }
const LOBES = [
  { x: 300, y: 200, r: 90, orbit: 10, speed: 0.4, phase: 0, pull: 0.1 },
  { x: 190, y: 215, r: 78, orbit: 16, speed: 0.33, phase: 1.1, pull: 0.06 },
  { x: 410, y: 185, r: 80, orbit: 16, speed: 0.36, phase: 2.4, pull: 0.06 },
  { x: 108, y: 240, r: 52, orbit: 26, speed: 0.5, phase: 3.3, pull: 0.1 },
  { x: 496, y: 160, r: 56, orbit: 24, speed: 0.46, phase: 4.6, pull: 0.1 },
  { x: 332, y: 92, r: 40, orbit: 30, speed: 0.6, phase: 5.2, pull: 0.14 },
  { x: 250, y: 314, r: 42, orbit: 28, speed: 0.55, phase: 0.7, pull: 0.14 },
] as const
/** El buscador: una gota que se estira hacia el puntero (o el scroll) sin despegarse del núcleo. */
const SEEKER = { r: 38, reach: 200, follow: 0.06 }

/**
 * Mancha líquida orgánica: siete lóbulos y una gota buscadora fundidos con un
 * filtro metaball SVG (`feGaussianBlur` + `feColorMatrix` que endurece el
 * alfa). Los lóbulos orbitan despacio, se separan y se vuelven a fundir; con
 * puntero fino la masa se inclina hacia el cursor y la gota se estira hacia
 * él. En táctil, la gota sigue el avance del scroll por la sección.
 *
 * Coste acotado: el SVG se pinta a mitad de resolución dentro de un marco con
 * `contain: strict` y se escala ×2 en el compositor (globals.css, `.goo`), así
 * que el desenfoque nunca cubre la pantalla entera. Un solo bucle
 * `requestAnimationFrame`, parado fuera de pantalla, con la pestaña oculta o
 * con la pausa compartida (`motion-pause`). Movimiento reducido: la mancha
 * quieta, sin bucle ni listeners. Decorativa (`aria-hidden`).
 */
export function GooeyBlob() {
  const root = React.useRef<HTMLDivElement>(null)
  const syncRef = React.useRef(() => {})
  const pausedRef = React.useRef(false)
  const paused = useMotionPaused()

  React.useEffect(() => {
    pausedRef.current = paused
    syncRef.current()
  }, [paused])

  React.useEffect(() => {
    const el = root.current
    const area = el?.parentElement
    const circles = el ? [...el.querySelectorAll<SVGCircleElement>("circle")] : []
    if (!el || !area || circles.length !== LOBES.length + 1) return
    const animate = matches(MOTION_OK)
    const fine = matches(FINE_POINTER)
    /** Punto de atracción en unidades del viewBox; `null` sin puntero dentro. */
    let pointer: [number, number] | null = null
    const seeker = { x: LOBES[0].x, y: LOBES[0].y }
    const lean = { x: 0, y: 0 }

    // `slice`: el viewBox cubre el marco y se recorta por el lado que sobra.
    const toView = (clientX: number, clientY: number): [number, number] => {
      const box = el.getBoundingClientRect()
      const scale = Math.max(box.width / VIEW.w, box.height / VIEW.h) || 1
      return [(clientX - box.left - (box.width - VIEW.w * scale) / 2) / scale, (clientY - box.top - (box.height - VIEW.h * scale) / 2) / scale]
    }
    const draw = (t: number) => {
      const target = pointer ?? scrollTarget()
      const dx = target[0] - LOBES[0].x
      const dy = target[1] - LOBES[0].y
      lean.x += (dx - lean.x) * 0.05
      lean.y += (dy - lean.y) * 0.05
      LOBES.forEach((lobe, i) => {
        const a = t * lobe.speed + lobe.phase
        circles[i].setAttribute("cx", (lobe.x + Math.cos(a) * lobe.orbit + lean.x * lobe.pull).toFixed(1))
        circles[i].setAttribute("cy", (lobe.y + Math.sin(a * 1.3) * lobe.orbit + lean.y * lobe.pull).toFixed(1))
      })
      // La gota no se aleja más de `reach` del núcleo: se estira, no se suelta.
      const len = Math.hypot(dx, dy)
      const k = len > SEEKER.reach ? SEEKER.reach / len : 1
      seeker.x += (LOBES[0].x + dx * k - seeker.x) * SEEKER.follow
      seeker.y += (LOBES[0].y + dy * k - seeker.y) * SEEKER.follow
      circles[LOBES.length].setAttribute("cx", seeker.x.toFixed(1))
      circles[LOBES.length].setAttribute("cy", seeker.y.toFixed(1))
    }
    /** Sin puntero, la gota recorre la mancha de arriba abajo mientras la sección cruza la pantalla. */
    const scrollTarget = (): [number, number] => {
      if (!animate) return [LOBES[0].x, LOBES[0].y]
      const box = el.getBoundingClientRect()
      const progress = Math.min(1, Math.max(0, (window.innerHeight - box.top) / (window.innerHeight + box.height)))
      return [LOBES[0].x + Math.sin(progress * Math.PI * 2) * 150, 60 + progress * 280]
    }

    let raf = 0
    let visible = false
    const start = performance.now()
    const frame = (now: number) => {
      draw((now - start) / 1000)
      raf = requestAnimationFrame(frame)
    }
    const sync = () => {
      const run = animate && visible && !document.hidden && !pausedRef.current
      if (run && !raf) raf = requestAnimationFrame(frame)
      else if (!run && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const move = (event: PointerEvent) => {
      pointer = toView(event.clientX, event.clientY)
    }
    const leave = () => {
      pointer = null
    }

    draw(0)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    io.observe(el)
    document.addEventListener("visibilitychange", sync)
    if (animate && fine) {
      area.addEventListener("pointermove", move, { passive: true })
      area.addEventListener("pointerleave", leave, { passive: true })
    }
    syncRef.current = sync
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener("visibilitychange", sync)
      area.removeEventListener("pointermove", move)
      area.removeEventListener("pointerleave", leave)
      syncRef.current = () => {}
    }
  }, [])

  return (
    <div ref={root} aria-hidden="true" className="goo">
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <filter id="goo-metaball" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="16" result="blur" />
            {/* Alfa ×24 − 10: el borde difuso se vuelve una línea nítida y los lóbulos cercanos se funden. */}
            <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
          <linearGradient id="goo-fill" gradientUnits="userSpaceOnUse" x1="80" y1="340" x2="520" y2="60">
            <stop offset="0" stopColor="#253BD6" />
            <stop offset="0.6" stopColor="#4F63FF" />
            <stop offset="1" stopColor="#00F0FF" />
          </linearGradient>
        </defs>
        <g filter="url(#goo-metaball)" fill="url(#goo-fill)">
          {LOBES.map((lobe, i) => (
            <circle key={i} cx={lobe.x} cy={lobe.y} r={lobe.r} />
          ))}
          <circle cx={LOBES[0].x} cy={LOBES[0].y} r={SEEKER.r} />
        </g>
      </svg>
    </div>
  )
}
