import Link from '@/components/site/SiteLink'
import { EnvelopeSimple, Phone, WhatsappLogo } from '@phosphor-icons/react/dist/ssr'
import { Logo } from './Logo'
import { PILLARS, serviceHref, servicesInPillar } from '@/content/services'
import type { SiteSetting } from '@/payload-types'
import { TrackedWhatsAppLink } from '@/components/analytics/TrackedWhatsAppLink'
import { SocialLinks } from './SocialLinks'
import { SOCIAL_WHATSAPP } from '@/lib/social'

const COMPANY = [
  { href: '/services', label: 'All services' },
  { href: '/pricing', label: 'Plans and pricing' },
  { href: '/case-studies', label: 'Case studies' },
  { href: '/insights', label: 'Insights' },
  { href: '/about', label: 'About Hypernet' },
  { href: '/contact', label: 'Contact us' },
]

export function Footer({ settings }: { settings: SiteSetting }) {
  const year = new Date().getFullYear()

  return (
    <footer className="night relative overflow-hidden border-t border-hairline">
      <div className="shell pt-20 lg:pt-24">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Logo />
            {settings.footerNote ? (
              <p className="mt-6 max-w-[34ch] text-[0.9375rem] leading-relaxed text-slate">
                {settings.footerNote}
              </p>
            ) : null}

            <div className="mt-8 grid gap-3">
              <a
                href={settings.phoneHref}
                className="inline-flex min-h-6 items-center gap-3 text-[0.9375rem] text-ink/85 transition-colors hover:text-accent-text"
              >
                <Phone size={18} aria-hidden="true" />
                {settings.phone}
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="inline-flex min-h-6 items-center gap-3 text-[0.9375rem] text-ink/85 transition-colors hover:text-accent-text"
              >
                <EnvelopeSimple size={18} aria-hidden="true" />
                {settings.email}
              </a>
              {settings.whatsapp ? (
                <TrackedWhatsAppLink
                  href={settings.whatsapp}
                  placement="footer"
                  className="inline-flex min-h-6 items-center gap-3 text-[0.9375rem] text-ink/85 transition-colors hover:text-accent-text"
                >
                  <WhatsappLogo size={18} aria-hidden="true" />
                  WhatsApp us
                </TrackedWhatsAppLink>
              ) : null}
            </div>

            <SocialLinks
              className="mt-6"
              whatsappHref={settings.whatsapp || SOCIAL_WHATSAPP.href}
              whatsappPlacement="footer"
            />
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-8 lg:grid-cols-5 lg:gap-6">
            {PILLARS.map((pillar) => (
              <div key={pillar.id}>
                <h2 className="t-meta text-warm-text">{pillar.name}</h2>
                <ul className="mt-5 grid gap-3">
                  {servicesInPillar(pillar.id).map((service) => (
                    <li key={service.slug}>
                      <Link
                        href={serviceHref(service.slug)}
                        className="text-[0.9375rem] text-ink/85 transition-colors hover:text-ink"
                      >
                        {service.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <h2 className="t-meta text-slate">Hypernet</h2>
              <ul className="mt-5 grid gap-3">
                {COMPANY.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[0.9375rem] text-ink/85 transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-5 border-t border-hairline pt-7 text-[0.8125rem] text-slate sm:flex-row sm:items-start sm:justify-between">
          <div className="leading-relaxed">
            <p>&copy; {year} Hypernet. Connectivity with a human voice.</p>
            {settings.addressLines?.length ? (
              <p className="mt-1">
                {settings.addressLines.map((entry) => entry.line).filter(Boolean).join(', ')}
              </p>
            ) : null}
            <p className="mt-1">
              Website developed by{' '}
              <a
                href="https://cloudia.co.za"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink/85 transition-colors hover:text-ink focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                CloudIA, Your Digital Growth Partner
              </a>
            </p>
          </div>
          {settings.legalLinks?.length ? (
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {settings.legalLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </footer>
  )
}
