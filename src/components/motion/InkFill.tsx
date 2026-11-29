"use client"

import * as React from "react"
import { matches, MOTION_OK } from "./media"

const TARGET = ".ink"

/**
 * Tinta líquida de los botones (`.ink`: variantes primaria y secundaria de
 * `buttonVariants`). Una sola isla delega en `document` y sólo escribe
 * `--x`/`--y` en px: el punto por el que el puntero o el dedo entra en el
 * botón. El CSS (globals.css, `.ink::before`) hace crecer desde ahí un
 * `clip-path: circle()` con el color de relleno, y al salir lo recoge hacia el
 * punto de salida.
 *
 * Funciona también en táctil (`pointerdown` antes de `:active`). Sin JS, con
 * teclado (`:focus-visible`) o con movimiento reducido, la tinta nace en el
 * centro; con movimiento reducido además no hay transición ni listeners.
 */
export function InkFill() {
  React.useEffect(() => {
    if (!matches(MOTION_OK)) return

    const mark = (event: PointerEvent) => {
      const el = (event.target as Element | null)?.closest?.<HTMLElement>(TARGET)
      // Moverse entre hijos del botón no es entrar ni salir: el centro no se toca.
      if (!el || (event.type !== "pointerdown" && el.contains(event.relatedTarget as Node | null))) return
      const box = el.getBoundingClientRect()
      el.style.setProperty("--x", `${Math.round(event.clientX - box.left)}px`)
      el.style.setProperty("--y", `${Math.round(event.clientY - box.top)}px`)
    }

    const options = { passive: true, capture: true }
    document.addEventListener("pointerover", mark, options)
    document.addEventListener("pointerout", mark, options)
    document.addEventListener("pointerdown", mark, options)
    return () => {
      document.removeEventListener("pointerover", mark, options)
      document.removeEventListener("pointerout", mark, options)
      document.removeEventListener("pointerdown", mark, options)
    }
  }, [])

  return null
}
