import { SITE_URL } from './seo'
import { TEAM_BYLINE, mediaUrl } from './utils'
import type { Post } from '../payload-types'

/** BlogPosting, and FAQPage when the article shows questions, built from the published entry. */
export function articleJsonLd(post: Post, author?: string | null) {
  const absolute = (path: string) => new URL(path, SITE_URL).href
  const url = absolute(`/insights/${post.slug}`)
  const images = [post.seo?.image, post.heroImage].map((image) => mediaUrl(image, 'og')).filter(Boolean)
  const posting = {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.title,
    description: post.seo?.description || post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    inLanguage: 'en-ZA',
    mainEntityOfPage: url,
    ...(images.length ? { image: images.map(absolute) } : {}),
    author: author
      ? { '@type': 'Person', name: author }
      : { '@type': 'Organization', name: TEAM_BYLINE, url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Hypernet',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: absolute('/android-chrome-512x512.png') },
    },
  }
  const faq = post.faqs?.length
    ? {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: post.faqs.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      }
    : null
  return { '@context': 'https://schema.org', '@graph': faq ? [posting, faq] : [posting] }
}
