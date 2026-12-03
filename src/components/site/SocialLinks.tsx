import { FacebookLogo, InstagramLogo, LinkedinLogo, WhatsappLogo } from '@phosphor-icons/react/dist/ssr'
import { TrackedWhatsAppLink } from '@/components/analytics/TrackedWhatsAppLink'
import { SOCIAL_PROFILES, type SocialProfileId } from '@/lib/social'
import { cn } from '@/lib/utils'

const ICONS = {
  facebook: FacebookLogo,
  instagram: InstagramLogo,
  linkedin: LinkedinLogo,
} satisfies Record<SocialProfileId, typeof FacebookLogo>

// 44px tap target around a 24px icon, with visible hover and keyboard focus states.
const LINK_CLASS =
  'inline-flex h-11 w-11 items-center justify-center rounded-full text-ink/85 transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

type Props = {
  /** When set, a WhatsApp icon is added using this existing link. */
  whatsappHref?: string | null
  whatsappPlacement?: 'footer' | 'contact-page'
  className?: string
}

export function SocialLinks({ whatsappHref, whatsappPlacement = 'footer', className }: Props) {
  return (
    <ul className={cn('-ml-2.5 flex flex-wrap items-center gap-1', className)}>
      {SOCIAL_PROFILES.map((profile) => {
        const Icon = ICONS[profile.id]
        return (
          <li key={profile.id}>
            <a
              href={profile.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Hypernet on ${profile.label}`}
              className={LINK_CLASS}
            >
              <Icon size={24} aria-hidden="true" />
            </a>
          </li>
        )
      })}
      {whatsappHref ? (
        <li>
          <TrackedWhatsAppLink
            href={whatsappHref}
            placement={whatsappPlacement}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Hypernet on WhatsApp"
            className={LINK_CLASS}
          >
            <WhatsappLogo size={24} aria-hidden="true" />
          </TrackedWhatsAppLink>
        </li>
      ) : null}
    </ul>
  )
}
