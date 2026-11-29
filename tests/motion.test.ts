import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Presupuesto de movimiento: ninguna librería de motion ni de estado. El
 * movimiento es CSS y WAAPI en islas mínimas (`src/components/motion`) y sigue
 * `prefers-reduced-motion`; estas librerías no deben volver al bundle sin una
 * decisión explícita.
 */
const BANNED = ["framer-motion", "motion", "zustand", "@base-ui/react"]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sourceFiles(join(dir, entry.name)) : /\.(ts|tsx)$/.test(entry.name) ? [join(dir, entry.name)] : []
  )
}

describe("motion budget", () => {
  it("keeps motion and state libraries out of the dependencies", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"))
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    expect(deps.filter((name) => BANNED.includes(name))).toEqual([])
  })

  it("never imports them from the source", () => {
    const offenders = sourceFiles(join(process.cwd(), "src")).filter((file) =>
      BANNED.some((name) => new RegExp(`from ["']${name}(/[^"']*)?["']`).test(readFileSync(file, "utf8")))
    )
    expect(offenders).toEqual([])
  })

  it("guards every CSS animation behind the reduced-motion preference", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8")
    expect(css).toContain("@media (prefers-reduced-motion: reduce)")
    expect(css).not.toContain("data-motion")
  })

  it("declares every `animation` shorthand inside a no-preference block", () => {
    const unguarded = declarations()
      .filter(({ declaration, stack }) => /^animation\s*:/.test(declaration) && !/^animation\s*:\s*none/.test(declaration) && !guarded(stack))
      .map(({ stack, declaration }) => `${stack.at(-1)} → ${declaration}`)
    expect(unguarded).toEqual([])
  })
})

/**
 * Las cinco piezas interactivas (tinta, mazo, mancha, enjambre y recorrido
 * fijado): cada transición suya respeta el movimiento reducido y su versión
 * quieta es la base, no una excepción.
 */
describe("interactive pieces", () => {
  const PIECES = /^\.(ink|deck|goo|swarm|pin)/

  it("guards every transition of the new pieces behind the no-preference block", () => {
    const unguarded = declarations()
      .filter(({ stack, declaration }) => PIECES.test(stack.at(-1) ?? "") && /^transition\s*:/.test(declaration) && !guarded(stack))
      .map(({ stack, declaration }) => `${stack.at(-1)} → ${declaration}`)
    expect(unguarded).toEqual([])
  })

  it("grows the ink from the pointer and falls back to the centre", () => {
    const rules = declarations().filter(({ stack }) => stack.at(-1) === ".ink::before")
    expect(rules.map(({ declaration }) => declaration)).toContain("clip-path: circle(0px at var(--x, 50%) var(--y, 50%))")
    // Encima del fondo del botón y debajo del texto, sin capturar el puntero.
    expect(rules.map(({ declaration }) => declaration)).toEqual(expect.arrayContaining(["z-index: -1", "pointer-events: none"]))
  })

  it("stacks the deck only with motion; the base is a static grid", () => {
    const stacked = declarations().filter(({ stack, declaration }) => stack.at(-1) === ".deck-card" && declaration === "grid-area: 1 / 1")
    expect(stacked.length).toBeGreaterThan(0)
    expect(stacked.every(({ stack }) => guarded(stack))).toBe(true)
    // El gesto horizontal es del mazo; el vertical, siempre de la página.
    expect(declarations().some(({ stack, declaration }) => stack.at(-1) === '.deck-card[data-pos="0"]' && declaration === "touch-action: pan-y")).toBe(true)
  })

  it("keeps the gooey blob inside a bounded, contained frame", () => {
    const goo = declarations().filter(({ stack }) => stack.at(-1) === ".goo").map(({ declaration }) => declaration)
    expect(goo).toEqual(expect.arrayContaining(["position: absolute", "contain: strict", "pointer-events: none"]))
  })

  it("pins the trajectory only on tall desktop viewports with motion and scroll timelines", () => {
    const sticky = declarations().filter(({ declaration }) => declaration === "position: sticky")
    const pin = sticky.filter(({ stack }) => stack.at(-1) === ".pin-frame")
    expect(pin).toHaveLength(1)
    expect(pin[0].stack).toEqual(
      expect.arrayContaining([
        "@supports (animation-timeline: view())",
        "@media (min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)",
      ])
    )
  })
})

/** Cada declaración de globals.css con la pila de bloques que la contiene (sin comentarios). */
function declarations() {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")
  const stack: string[] = []
  const found: { stack: string[]; declaration: string }[] = []
  let prelude = ""
  const flush = () => {
    const declaration = prelude.trim().replace(/\s+/g, " ")
    if (declaration) found.push({ stack: [...stack], declaration })
    prelude = ""
  }
  for (const char of css) {
    if (char === "{") {
      stack.push(prelude.trim().replace(/\s+/g, " "))
      prelude = ""
    } else if (char === "}") {
      flush()
      stack.pop()
    } else if (char === ";") {
      flush()
    } else {
      prelude += char
    }
  }
  return found
}

const guarded = (stack: string[]) => stack.some((rule) => rule.includes("prefers-reduced-motion: no-preference"))
