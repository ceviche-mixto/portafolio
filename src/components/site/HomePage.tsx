import { GlobalBackdrop } from "@/components/motion/GlobalBackdrop"
import { HeroSection } from "@/features/hero/HeroSection"
import { ProjectsSection } from "@/features/projects/ProjectsSection"
import { EngineeringSection } from "@/features/engineering/EngineeringSection"
import { TrajectorySection } from "@/features/trajectory/TrajectorySection"
import { ContactSection } from "@/features/contact/ContactSection"
import { SiteFooter } from "@/features/contact/SiteFooter"
import { JsonLd } from "@/components/seo/JsonLd"
import type { Language } from "@/lib/language"
import { homeStructuredData } from "@/lib/structured-data"

/**
 * Portada, idéntica en estructura para cada idioma: quién soy, trabajo
 * seleccionado, enfoque de ingeniería, trayectoria y contacto. La retícula
 * global va fija detrás de todas las secciones. El pie omite su bloque de
 * contacto: aquí la sección «Contacto» lo acaba de mostrar.
 */
export function HomePage({ lang }: { lang: Language }) {
  return (
    <>
      <GlobalBackdrop />
      <main id="contenido" tabIndex={-1} className="relative overflow-x-clip">
        <HeroSection lang={lang} />
        <ProjectsSection lang={lang} />
        <EngineeringSection lang={lang} />
        <TrajectorySection lang={lang} />
        <ContactSection lang={lang} />
      </main>
      <SiteFooter lang={lang} contact={false} />
      <JsonLd data={homeStructuredData(lang)} />
    </>
  )
}
