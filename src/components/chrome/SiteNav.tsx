"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"
import { activeSection } from "@/lib/navigation"
import { cn } from "@/lib/utils"

/**
 * Barra fija con scroll-spy. No escucha el scroll: un IntersectionObserver
 * avisa cuando una sección cruza la línea de activación (justo bajo la
 * cabecera) o cuando se llega al final, y sólo entonces se mide. Los
 * controles llegan ya renderizados desde el servidor.
 *
 * - Sobre la tinta del hero (`[data-header-ink]`) la barra es de tinta y pasa
 *   a papel al bajar; sólo cambian colores, así que no mueve nada (CLS 0).
 * - En móvil es una sola fila: las anclas se despliegan desde un botón, por
 *   encima del contenido, y se recogen al elegir una, con Escape o al tocar
 *   fuera.
 */
export function SiteNav({
  home,
  menuLabel,
  sections: links,
  controls,
}: {
  home: string
  menuLabel: string
  sections: { id: string; href: string; label: string }[]
  controls: React.ReactNode
}) {
  const [active, setActive] = React.useState<string | null>(null)
  const pathname = usePathname()
  // En la portada se pinta ya de tinta desde el HTML: el hero está debajo.
  const [overInk, setOverInk] = React.useState(pathname === home)
  const [open, setOpen] = React.useState(false)
  const headerRef = React.useRef<HTMLElement>(null)
  const menuRef = React.useRef<HTMLButtonElement>(null)
  const listId = React.useId()

  React.useEffect(() => {
    const sections = links.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    )
    if (sections.length === 0) return

    let headerHeight = 63
    let band: IntersectionObserver | null = null
    const update = () => {
      const positions = sections.map((el) => ({ id: el.id, top: el.getBoundingClientRect().top }))
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3
      setActive(activeSection(positions, headerHeight + 24, atBottom))
    }
    // Franja de 1 px a la altura de activación; se rehace si cambia la cabecera o la ventana.
    const observe = () => {
      band?.disconnect()
      const line = Math.round(headerHeight + 24)
      band = new IntersectionObserver(update, {
        rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px`,
      })
      sections.forEach((el) => band?.observe(el))
    }
    // La última sección puede ser más corta que la pantalla: el pie visible marca el final.
    const end = new IntersectionObserver(update, { threshold: 1 })
    const footer = document.querySelector("footer")
    if (footer) end.observe(footer)
    const resize = new ResizeObserver(([entry]) => {
      headerHeight = entry.target.getBoundingClientRect().height
      document.documentElement.style.setProperty("--header-height", `${headerHeight}px`)
      observe()
      update()
    })
    if (headerRef.current) resize.observe(headerRef.current)
    window.addEventListener("resize", observe, { passive: true })
    observe()
    update()
    return () => {
      band?.disconnect()
      end.disconnect()
      resize.disconnect()
      window.removeEventListener("resize", observe)
    }
  }, [links])

  // Tinta mientras el bloque oscuro del hero pasa por debajo de la barra.
  React.useEffect(() => {
    const ink = document.querySelector("[data-header-ink]")
    const header = headerRef.current
    if (!ink || !header) return setOverInk(false)
    let watch: IntersectionObserver | null = null
    const observe = () => {
      watch?.disconnect()
      const bottom = Math.max(0, window.innerHeight - header.getBoundingClientRect().height)
      watch = new IntersectionObserver(([entry]) => setOverInk(entry.isIntersecting), { rootMargin: `0px 0px -${bottom}px 0px` })
      watch.observe(ink)
    }
    observe()
    window.addEventListener("resize", observe, { passive: true })
    return () => {
      watch?.disconnect()
      window.removeEventListener("resize", observe)
    }
  }, [])

  // Menú móvil abierto: Escape lo cierra y devuelve el foco; tocar fuera, también lo cierra.
  React.useEffect(() => {
    if (!open) return
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      menuRef.current?.focus()
    }
    const outside = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("keydown", key)
    document.addEventListener("pointerdown", outside)
    return () => {
      document.removeEventListener("keydown", key)
      document.removeEventListener("pointerdown", outside)
    }
  }, [open])

  return (
    <header
      ref={headerRef}
      className={cn(
        "fixed top-0 left-0 right-0 z-[100] border-b border-soft/60 bg-background/95 backdrop-blur-md transition-colors duration-300 motion-reduce:transition-none",
        overInk && "theme-ink"
      )}
    >
      <div className="relative mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:gap-3 sm:py-3 md:px-6">
        <a
          href={home}
          className="tactile flex min-h-11 min-w-11 flex-none items-center justify-center rounded-lg px-2 py-1 font-mono text-sm font-bold tracking-tight text-foreground transition-colors hover:text-highlight"
        >
          <span>GL<span className="text-highlight">.</span></span>
          <span className="sr-only"> Giancarlo Larios</span>
        </a>

        <nav aria-label={menuLabel} className="flex min-w-0 flex-1 justify-end sm:justify-start">
          <button
            ref={menuRef}
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(!open)}
            className="tactile flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-subtle transition-colors hover:border-strong hover:text-foreground sm:hidden"
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            <span className="sr-only">{menuLabel}</span>
          </button>
          {/* Móvil: panel bajo la barra, por encima del contenido. Desde `sm`, fila en línea. */}
          <ul
            id={listId}
            className={cn(
              "absolute inset-x-0 top-full grid grid-cols-2 gap-1 border-b border-soft/60 bg-background p-3 shadow-[0_16px_24px_-20px_rgb(21_23_28/0.5)] sm:static sm:flex sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none",
              !open && "max-sm:hidden"
            )}
          >
            {links.map((section) => {
              const isActive = active === section.id
              return (
                <li key={section.id} className="flex-none">
                  <a
                    href={section.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive ? "true" : undefined}
                    className={
                      "tactile flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight sm:text-xs md:px-2.5 md:text-sm " +
                      (isActive
                        ? "bg-surface-raised/80 text-foreground"
                        : "text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span>{section.label}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex flex-none items-center gap-2">
          {controls}
        </div>
      </div>

      {/* Progreso de lectura. Ligado al scroll del documento desde CSS, así que
          no hay listener ni estado de React: el navegador lo interpola en el
          compositor. Donde no exista `animation-timeline`, no se muestra. */}
      <div
        className="scroll-progress h-0.5 w-full origin-left bg-highlight"
        aria-hidden="true"
      />
    </header>
  )
}
