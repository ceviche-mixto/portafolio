/**
 * Fondo de la portada: una retícula de plano tenue y quieta, fija detrás del
 * contenido (`fixed inset-0 -z-10`), sólo CSS (globals.css, `.gb`). El neón y
 * el movimiento viven en el hero; aquí nada se mueve ni cruza el texto.
 *
 * `aria-hidden` y `pointer-events: none`; no ocupa sitio en el flujo (CLS 0).
 */
export function GlobalBackdrop() {
  return (
    <div className="gb pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <div className="gb-grid" />
    </div>
  )
}
