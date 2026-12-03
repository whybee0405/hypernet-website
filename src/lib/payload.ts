import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF, COMPANY_ADDRESS, WHATSAPP_HREF } from './contact'
import 'server-only'
import { cache } from 'react'
import { createCloudia, type PayloadWhere } from '@cloudia-cms/client'
import type {
  CaseStudy,
  HomePage,
  Media,
  Plan,
  Post,
  SiteSetting,
  Testimonial,
} from '../payload-types'

/**
 * The site's one data layer. Content comes from the CloudIA CMS container over
 * the Docker network (CLOUDIA_URL, http://cms:8787 in compose), through its
 * Payload-compatible API, so documents keep the shapes in payload-types.ts.
 *
 * The CMS serves published entries only: there is no draft filter to forget
 * here, and nothing on this path can return unpublished work. Every request
 * carries the `cms` tag, which the publish webhook (src/app/hooks/revalidate)
 * purges together with the prerendered pages.
 *
 * The file keeps its old name so the pages importing `@/lib/payload` did not
 * have to change in the same commit as the CMS swap.
 */
export const CMS_TAG = 'cms'

const cmsUrl = () => {
  const url = process.env.CLOUDIA_URL
  if (!url) throw new Error('CLOUDIA_URL is not set. It is the CMS address the server reaches, e.g. http://cms:8787.')
  return url
}

export const getClient = cache(async () =>
  createCloudia({ url: cmsUrl(), requestInit: { next: { tags: [CMS_TAG] } } }),
)

/* -------------------------------------------------------------------------- */
/* Globals                                                                     */
/* -------------------------------------------------------------------------- */

export const getSiteSettings = cache(async (): Promise<SiteSetting> => {
  const cms = await getClient()
  const settings = await cms.findGlobal<SiteSetting>({ slug: 'site-settings', depth: 1 })
  return {
    ...settings,
    email: CONTACT_EMAIL,
    phone: CONTACT_PHONE,
    phoneHref: CONTACT_PHONE_HREF,
    whatsapp: WHATSAPP_HREF,
    addressLines: COMPANY_ADDRESS.map((line) => ({ line })),
  }
})

export const getHomePage = cache(async (): Promise<HomePage> => {
  const cms = await getClient()
  return cms.findGlobal<HomePage>({ slug: 'home-page', depth: 2 })
})

/* -------------------------------------------------------------------------- */
/* Media                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * The whole media library, read once per render.
 *
 * CloudIA CMS 2.1.1's Payload-compatible media list ignores `where`, so lookups
 * by filename happen here instead. The list holds at most 100 documents; the
 * library has 22, and a missing file logs rather than failing the page.
 */
const getMediaLibrary = cache(async (): Promise<Media[]> => {
  const cms = await getClient()
  const result = await cms.find<Media>({ collection: 'media', limit: 100, depth: 0 })
  if (result.totalDocs > result.docs.length) {
    console.warn(`Media library has ${result.totalDocs} files; only the first ${result.docs.length} are searched by filename.`)
  }
  return result.docs
})

/**
 * Look a library image up by its filename.
 *
 * Static marketing pages reference their supporting photography this way so the
 * alt text and the generated size variants still come from the CMS record,
 * rather than hardcoding a path and losing both.
 */
export const getMediaByFilename = cache(async (filename: string): Promise<Media | null> => {
  const library = await getMediaLibrary()
  return library.find((doc) => doc.filename === filename) ?? null
})

/** Batch variant, so a page resolves all of its imagery in one round trip. */
export const getMediaMap = cache(
  async (...filenames: string[]): Promise<Record<string, Media | null>> => {
    const library = await getMediaLibrary()
    return Object.fromEntries(
      filenames.map((name) => [name, library.find((doc) => doc.filename === name) ?? null]),
    )
  },
)

/* -------------------------------------------------------------------------- */
/* Articles                                                                    */
/* -------------------------------------------------------------------------- */

/*
 * The `draft` arguments are kept so the pages' calls stay valid, but they no
 * longer widen anything: previews of unpublished work come from the CMS's own
 * preview links, not from Next's draft mode.
 */

export const getPosts = cache(
  async ({
    limit = 12,
    category,
  }: { limit?: number; category?: string; draft?: boolean } = {}): Promise<Post[]> => {
    const cms = await getClient()
    const where: PayloadWhere | undefined = category ? { category: { equals: category } } : undefined
    const result = await cms.find<Post>({
      collection: 'posts',
      limit,
      depth: 2,
      sort: '-publishedAt',
      where,
    })
    return result.docs
  },
)

export const getPostBySlug = cache(async (slug: string, _draft = false): Promise<Post | null> => {
  const cms = await getClient()
  const result = await cms.find<Post>({
    collection: 'posts',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  })
  return result.docs[0] ?? null
})

/* -------------------------------------------------------------------------- */
/* Case studies                                                                */
/* -------------------------------------------------------------------------- */

export const getCaseStudies = cache(
  async ({
    limit = 12,
    featured,
  }: { limit?: number; featured?: boolean; draft?: boolean } = {}): Promise<CaseStudy[]> => {
    const cms = await getClient()
    const result = await cms.find<CaseStudy>({
      collection: 'case-studies',
      limit,
      depth: 2,
      sort: '-publishedAt',
      where: featured ? { featured: { equals: true } } : undefined,
    })
    return result.docs
  },
)

export const getCaseStudyBySlug = cache(
  async (slug: string, _draft = false): Promise<CaseStudy | null> => {
    const cms = await getClient()
    const result = await cms.find<CaseStudy>({
      collection: 'case-studies',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 2,
    })
    return result.docs[0] ?? null
  },
)

/* -------------------------------------------------------------------------- */
/* Plans and testimonials                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Only verified plans reach the public site. BRAND.md compliance rule 8:
 * publish only verified plan and support figures.
 */
export const getPlans = cache(async (): Promise<Plan[]> => {
  const cms = await getClient()
  const result = await cms.find<Plan>({
    collection: 'plans',
    limit: 10,
    sort: 'order',
    where: { verified: { equals: true } },
  })
  return result.docs
})

export const getTestimonials = cache(async (limit = 6): Promise<Testimonial[]> => {
  const cms = await getClient()
  const result = await cms.find<Testimonial>({
    collection: 'testimonials',
    limit,
    depth: 1,
    sort: 'order',
  })
  return result.docs
})
