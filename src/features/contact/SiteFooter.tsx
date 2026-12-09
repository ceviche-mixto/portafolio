import { Mail } from "lucide-react"
import { SocialLinks } from "@/components/chrome/SocialLinks"
import { CopyEmailButton } from "@/components/ui/CopyEmailButton"
import { buttonVariants } from "@/components/ui/button-variants"
import { translations } from "@/lib/i18n"
import type { Language } from "@/lib/language"
import { CV_FILES, IDENTITY } from "@/lib/site"

/**
 * Pie de tinta. Con `contact` (por defecto) cierra cada página con la salida
 * a contacto: correo, copiarlo, el CV del idioma, ubicación y disponibilidad,
 * y los perfiles. La portada lo omite porque su sección «Contacto» va justo
 * encima.
 */
export function SiteFooter({ lang, contact = true }: { lang: Language; contact?: boolean }) {
  const t = translations[lang]

  return (
    <footer className="theme-ink w-full py-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6">
        {contact && (
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="text-2xl font-bold tracking-tight text-balance text-foreground">{t.contact.sectionTitle}</p>
              <p className="mt-3 text-body">
                {IDENTITY.name} · {lang === "es" ? IDENTITY.titleEs : IDENTITY.titleEn}
              </p>
              <p className="mt-1 font-mono text-sm text-muted-foreground">{t.hero.availability}</p>
              <a
                href={`mailto:${IDENTITY.email}`}
                className="mt-4 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-highlight [overflow-wrap:anywhere] underline underline-offset-4"
              >
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span>{IDENTITY.email}</span>
              </a>
            </div>
            <div className="flex flex-wrap items-start gap-3">
              <CopyEmailButton
                email={IDENTITY.email}
                labels={{ idle: t.contact.copy, copied: t.contact.copied, failed: t.contact.copyFailed, pill: t.contact.copiedPill }}
              />
              <a
                href={CV_FILES[lang]}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t.hero.secondary} (${t.nav.newTab})`}
                className={buttonVariants({ variant: "secondary" })}
              >
                <span>{t.hero.secondary}</span>
              </a>
              <SocialLinks newTabHint={t.nav.newTab} />
            </div>
          </div>
        )}
        <div className="flex flex-col items-center gap-2 border-t border-soft pt-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-sm font-medium text-muted-foreground">
            {IDENTITY.name} © {new Date().getFullYear()}. {t.contact.rights}
          </p>
          <p className="font-mono text-xs text-muted-foreground">{t.contact.builtWith}</p>
        </div>
      </div>
    </footer>
  )
}
