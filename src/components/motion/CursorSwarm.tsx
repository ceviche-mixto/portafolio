"use client"

import * as React from "react"
import { FINE_POINTER, matches, MOTION_OK } from "./media"

const QUERY = `${FINE_POINTER} and ${MOTION_OK}`
/** Fondo y texto de cada etiqueta: contraste ≥ 5:1 en todas (blanco/cobalto 7.9, tinta/terracota 9, papel/tinta 15.8, tinta/cian 12.7, tinta/magenta 5). */
const COLORS = [
  ["#253BD6", "#FFFFFF"],
  ["#ECA888", "#15171C"],
  ["#15171C", "#F5F0E8"],
  ["#00F0FF", "#15171C"],
  ["#FF2A85", "#15171C"],
] as const
/** Hueco de cada cursor alrededor del puntero (px) y su lerp por fotograma a 60 fps: cuanto más lejos, más tarde llega. */
export const SLOTS = [
  [-38, 28, 0.2],
  [34, 44, 0.16],
  [-64, -20, 0.13],
  [58, -30, 0.105],
  [8, 72, 0.085],
] as const

function subscribe(onChange: () => void) {
  const list = window.matchMedia?.(QUERY)
  list?.addEventListener("change", onChange)
  return () => list?.removeEventListener("change", onChange)
}

/**
 * Enjambre de cursores dentro de la sección de contacto: 4–6 micro-cursores
 * vectoriales con una etiqueta breve (las fases de construir un sistema)
 * siguen al puntero, cada uno con su hueco y un lerp más lento que el
 * anterior, así llegan escalonados, como colaboradores en un lienzo compartido.
 *
 * Sólo existe con puntero fino y movimiento permitido: en táctil no se monta
 * nada ni se añade ningún listener. El bucle `requestAnimationFrame` corre
 * sólo mientras el puntero está dentro o los cursores no han llegado, y se
 * para fuera de pantalla. Decorativo: `aria-hidden` y sin eventos de puntero.
 */
export function CursorSwarm({ labels }: { labels: string[] }) {
  const enabled = React.useSyncExternalStore(subscribe, () => matches(QUERY), () => false)
  const root = React.useRef<HTMLDivElement>(null)
  const cursors = labels.slice(0, SLOTS.length)

  React.useEffect(() => {
    const layer = root.current
    const area = layer?.parentElement
    if (!enabled || !layer || !area) return
    const items = [...layer.children] as HTMLElement[]
    const points = items.map(() => ({ x: 0, y: 0 }))
    const client = { x: 0, y: 0 }
    let target = { x: 0, y: 0 }
    let box: DOMRect | null = null
    let inside = false
    let visible = true
    let raf = 0
    let last = 0

    const local = () => {
      box ??= area.getBoundingClientRect()
      target = { x: client.x - box.left, y: client.y - box.top }
    }
    const frame = (now: number) => {
      const steps = Math.min(4, Math.max(0, (now - last) / (1000 / 60)))
      last = now
      let settled = true
      items.forEach((item, i) => {
        const [ox, oy, rate] = SLOTS[i]
        const k = 1 - (1 - rate) ** steps
        const p = points[i]
        p.x += (target.x + ox - p.x) * k
        p.y += (target.y + oy - p.y) * k
        if (Math.abs(target.x + ox - p.x) > 0.3 || Math.abs(target.y + oy - p.y) > 0.3) settled = false
        item.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
      })
      raf = settled || !visible ? 0 : requestAnimationFrame(frame)
    }
    const wake = () => {
      if (raf || !visible) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const enter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      client.x = event.clientX
      client.y = event.clientY
      box = null
      local()
      // Salen del puntero y se abren hacia su hueco.
      points.forEach((p) => Object.assign(p, target))
      inside = true
      layer.dataset.active = ""
      wake()
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      if (!inside) return enter(event)
      client.x = event.clientX
      client.y = event.clientY
      local()
      wake()
    }
    const leave = () => {
      inside = false
      delete layer.dataset.active
    }
    // El contenido se desplaza bajo un puntero quieto: la medida caduca y el objetivo se recalcula.
    const scroll = () => {
      box = null
      if (!inside) return
      local()
      wake()
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible) {
        cancelAnimationFrame(raf)
        raf = 0
        leave()
      }
    })
    io.observe(area)
    const options = { passive: true }
    area.addEventListener("pointerenter", enter, options)
    area.addEventListener("pointermove", move, options)
    area.addEventListener("pointerleave", leave, options)
    window.addEventListener("scroll", scroll, options)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      area.removeEventListener("pointerenter", enter)
      area.removeEventListener("pointermove", move)
      area.removeEventListener("pointerleave", leave)
      window.removeEventListener("scroll", scroll)
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <div ref={root} aria-hidden="true" className="swarm">
      {cursors.map((label, i) => {
        const [bg, fg] = COLORS[i % COLORS.length]
        return (
          <span key={label} className="swarm-cursor">
            <svg viewBox="0 0 14 18" width="14" height="18" focusable="false">
              <path d="M1 1v14.5l4-3.8 2.7 5.8 2.6-1.2-2.7-5.6H13z" fill={bg} stroke={i === 2 ? "#F5F0E8" : "#15171C"} strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            <span className="swarm-label" style={{ background: bg, color: fg }}>
              {label}
            </span>
          </span>
        )
      })}
    </div>
  )
}
