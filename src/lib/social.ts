import { WHATSAPP_HREF } from './contact'

/** Hypernet's social profiles. Read these from here rather than hardcoding URLs in components. */
export const SOCIAL_PROFILES = [
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/hypernet.co.za' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/hypernetsa' },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/hypernet-sa' },
] as const

export type SocialProfileId = (typeof SOCIAL_PROFILES)[number]['id']

/** WhatsApp reuses the existing contact link instead of defining a second one. */
export const SOCIAL_WHATSAPP = { id: 'whatsapp', label: 'WhatsApp', href: WHATSAPP_HREF } as const

/** Profile URLs for the Organization JSON-LD `sameAs` array. */
export const SOCIAL_SAME_AS: string[] = SOCIAL_PROFILES.map((profile) => profile.href)
