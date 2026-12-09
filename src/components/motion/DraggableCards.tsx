"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { canAnimate } from "./media"

/** Lanzamiento: un tercio del ancho de la tarjeta o 0,55 px/ms (550 px/s) en el último tramo. */
const THROW = { distance: 0.32, speed: 0.55 }
/** px antes de capturar el puntero: un toque o un clic en un enlace sigue siendo un clic. */
const SLOP = 6
const FLING_MS = 320

/**
 * Muelle amortiguado (masa 1) muestreado como easing `linear()` de WAAPI: el
 * rebote elástico sin librería. Integra a 120 Hz hasta que se asienta.
 */
export function spring(stiffness = 210, damping = 17) {
  const samples: number[] = []
  let x = 0
  let v = 0
  for (let step = 0; step < 360; step++) {
    v += (-stiffness * (x - 1) - damping * v) / 120
    x += v / 120
    samples.push(x)
    if (Math.abs(x - 1) < 0.002 && Math.abs(v) < 0.02) break
  }
  const every = Math.ceil(samples.length / 48)
  const points = samples.filter((_, i) => i % every === 0).map((p) => p.toFixed(3))
  return { easing: `linear(0, ${points.join(", ")}, 1)`, duration: Math.round((samples.length / 120) * 1000) }
}

let springCache: { easing: string; duration: number } | null = null
const springEasing = () => {
  springCache ??= typeof CSS !== "undefined" && CSS.supports?.("animation-timing-function", "linear(0, 1)")
    ? spring()
    : { easing: "cubic-bezier(0.34, 1.56, 0.64, 1)", duration: 640 }
  return springCache
}

type Labels = { label: string; prev: string; next: string; hint: string }

/**
 * Mazo de tarjetas apiladas en perspectiva. La de arriba se arrastra con
 * Pointer Events: pasado el umbral (distancia o velocidad) sale lanzada y
 * vuelve al fondo del mazo con un muelle (WAAPI con easing `linear()`); sin
 * llegar, regresa a su sitio con el mismo muelle.
 *
 * - El puntero se captura (`setPointerCapture`) sólo al pasar 6 px en
 *   horizontal: un toque en el enlace de la tarjeta sigue navegando.
 * - `touch-action: pan-y` (globals.css): en táctil el scroll vertical nunca
 *   queda bloqueado.
 * - Botones y flechas ← → hacen lo mismo; el foco que entra en una tarjeta
 *   de detrás la trae arriba, así el recorrido con Tab lee todo el mazo. El
 *   estado «02 / 03 · nombre» se anuncia en una región `polite`.
 * - Movimiento reducido o sin JS: rejilla estática con todo a la vista, sin
 *   controles ni listeners (globals.css, `.deck-stack`).
 */
export function DraggableCards({ labels, names, children }: { labels: Labels; names: string[]; children: React.ReactNode }) {
  const cards = React.Children.toArray(children)
  const [order, setOrder] = React.useState(() => cards.map((_, i) => i))
  const list = React.useRef<HTMLUListElement>(null)
  /** Tarjeta en una posición del mazo (0 arriba, −1 al fondo), leída del DOM ya renderizado. */
  const cardAt = (pos: number) => {
    const all = [...(list.current?.children ?? [])] as HTMLElement[]
    return all.find((card) => card.dataset.pos === String(pos < 0 ? all.length + pos : pos))
  }

  /** La tarjeta de arriba sale lanzada hacia `dir` desde donde esté y vuelve al fondo. */
  const fling = React.useCallback((dir: number, from = { x: 0, y: 0, r: 0 }) => {
    const el = cardAt(0)
    setOrder((o) => [...o.slice(1), o[0]])
    if (!el || !canAnimate()) return
    const out = { x: dir * el.offsetWidth * 1.15, y: from.y + 36, r: dir * 16 }
    el.dataset.flying = ""
    el.style.translate = ""
    el.style.rotate = ""
    const away = el.animate(
      [
        { translate: `${from.x}px ${from.y}px`, rotate: `${from.r}deg` },
        { translate: `${out.x}px ${out.y}px`, rotate: `${out.r}deg` },
      ],
      { duration: FLING_MS, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "forwards" }
    )
    const back = () => {
      delete el.dataset.flying
      away.cancel()
      const { easing, duration } = springEasing()
      el.animate([{ translate: `${out.x}px ${out.y}px`, rotate: `${out.r}deg` }, { translate: "0px 0px", rotate: "0deg" }], { duration, easing })
    }
    away.finished.then(back, () => delete el.dataset.flying)
  }, [])

  const next = React.useCallback(() => fling(1), [fling])
  /** La del fondo entra desde la izquierda; ya fuera del marco cuando sube encima. */
  const prev = React.useCallback(() => {
    const el = cardAt(-1)
    if (el && canAnimate()) {
      const { easing, duration } = springEasing()
      el.animate([{ translate: `${-el.offsetWidth * 1.15}px 36px`, rotate: "-16deg" }, { translate: "0px 0px", rotate: "0deg" }], { duration, easing })
    }
    setOrder((o) => [o.at(-1)!, ...o.slice(0, -1)])
  }, [])

  // Arrastre de la tarjeta de arriba; sin listeners con movimiento reducido.
  React.useEffect(() => {
    const root = list.current
    if (!root || !canAnimate()) return
    let drag: { el: HTMLElement; id: number; x: number; y: number; dx: number; dy: number; active: boolean; trail: [number, number][] } | null = null

    const down = (event: PointerEvent) => {
      const el = (event.target as Element).closest<HTMLElement>(".deck-card")
      if (!el || el.dataset.pos !== "0" || event.button !== 0 || el.dataset.flying !== undefined) return
      drag = { el, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, active: false, trail: [[event.clientX, event.timeStamp]] }
    }
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      drag.dx = event.clientX - drag.x
      drag.dy = event.clientY - drag.y
      if (!drag.active) {
        // Un gesto vertical es scroll: se suelta sin tocar la tarjeta.
        if (Math.abs(drag.dy) > SLOP && Math.abs(drag.dy) > Math.abs(drag.dx)) return void (drag = null)
        if (Math.abs(drag.dx) < SLOP) return
        drag.active = true
        drag.el.setPointerCapture(drag.id)
        drag.el.dataset.dragging = ""
        window.getSelection()?.removeAllRanges()
      }
      drag.trail = [...drag.trail.filter(([, t]) => event.timeStamp - t < 100), [event.clientX, event.timeStamp]]
      drag.el.style.translate = `${drag.dx}px ${drag.dy * 0.25}px`
      drag.el.style.rotate = `${Math.max(-14, Math.min(14, drag.dx * 0.05))}deg`
    }
    const up = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      const { el, dx, dy, active, trail } = drag
      drag = null
      if (!active) return
      delete el.dataset.dragging
      // Tras arrastrar no hay clic: el enlace de la tarjeta no debe abrirse al soltar.
      // El clic llega en la misma tarea que `pointerup`; si no llega, el filtro se retira.
      root.addEventListener("click", swallow, { capture: true, once: true })
      setTimeout(() => root.removeEventListener("click", swallow, { capture: true }))
      const [x0, t0] = trail[0]
      const speed = event.type === "pointerup" ? (event.clientX - x0) / Math.max(1, event.timeStamp - t0) : 0
      const from = { x: dx, y: dy * 0.25, r: Math.max(-14, Math.min(14, dx * 0.05)) }
      const thrown = Math.abs(dx) > el.offsetWidth * THROW.distance || Math.abs(speed) > THROW.speed
      if (thrown && event.type === "pointerup") return fling(Math.sign(Math.abs(speed) > THROW.speed ? speed : dx), from)
      el.style.translate = ""
      el.style.rotate = ""
      const { easing, duration } = springEasing()
      el.animate([{ translate: `${from.x}px ${from.y}px`, rotate: `${from.r}deg` }, { translate: "0px 0px", rotate: "0deg" }], { duration, easing })
    }
    const swallow = (click: Event) => {
      click.preventDefault()
      click.stopPropagation()
    }
    const nativeDrag = (event: DragEvent) => event.preventDefault()

    root.addEventListener("pointerdown", down)
    root.addEventListener("pointermove", move)
    root.addEventListener("pointerup", up)
    root.addEventListener("pointercancel", up)
    root.addEventListener("dragstart", nativeDrag)
    return () => {
      root.removeEventListener("pointerdown", down)
      root.removeEventListener("pointermove", move)
      root.removeEventListener("pointerup", up)
      root.removeEventListener("pointercancel", up)
      root.removeEventListener("dragstart", nativeDrag)
    }
  }, [fling])

  const keys = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    event.preventDefault()
    if (event.key === "ArrowRight") next()
    else prev()
  }
  // El foco en una tarjeta de detrás la sube: el orden cíclico se conserva.
  const focus = (event: React.FocusEvent) => {
    const index = [...(list.current?.children ?? [])].findIndex((card) => card.contains(event.target))
    if (index > -1 && order[0] !== index) setOrder((o) => [...o.slice(o.indexOf(index)), ...o.slice(0, o.indexOf(index))])
  }

  const total = cards.length
  const pad = (n: number) => String(n).padStart(2, "0")

  return (
    <div className="deck relative" onKeyDown={keys}>
      <ul ref={list} className="deck-stack" aria-label={labels.label} onFocus={focus}>
        {cards.map((card, i) => {
          const pos = order.indexOf(i)
          return (
            <li key={i} className="deck-card" data-pos={pos} style={{ "--pos": pos, "--side": pos % 2 ? 1 : -1 } as React.CSSProperties}>
              {card}
            </li>
          )
        })}
      </ul>
      {/* Superficie opaca: el texto se mide contra ella aunque la mancha pase por detrás. */}
      <div className="mx-auto mt-6 flex w-fit items-center gap-3 rounded-full border border-border bg-card p-1.5 motion-reduce:hidden">
        <button type="button" onClick={prev} aria-label={labels.prev} className="tactile flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-subtle transition-colors hover:border-strong hover:text-foreground">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <p className="min-w-28 text-center font-mono text-xs tracking-widest text-muted-foreground uppercase">
          <span aria-live="polite">
            {pad(order[0] + 1)} / {pad(total)}
            <span className="sr-only"> · {names[order[0]]}</span>
          </span>
          <span className="mt-1 block text-[0.6875rem] tracking-normal normal-case">{labels.hint}</span>
        </p>
        <button type="button" onClick={next} aria-label={labels.next} className="tactile flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-subtle transition-colors hover:border-strong hover:text-foreground">
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
