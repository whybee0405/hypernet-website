import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import path from 'node:path'
import { modernImage } from '@/lib/optimize-image'

export const runtime = 'nodejs'

// Collapse duplicate work and bound CPU/memory use on cache misses.
const generating = new Map<string, Promise<Buffer>>()

/**
 * WebP copies of CMS uploads, within the 200 KB delivery budget.
 *
 * The original comes from the CMS over the Docker network and the result is
 * cached on the web container's own volume (OPTIMIZED_MEDIA_DIR). The CMS sends
 * no Last-Modified, so the cache file is keyed on the original's byte size as
 * well as its name: an upload replaced under the same name gets a new copy.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpe?g|png|webp)\.webp$/i.test(filename)) return new Response('Image not found', { status: 404 })
  const cms = process.env.CLOUDIA_URL
  if (!cms) {
    console.error('CLOUDIA_URL is not set; cannot deliver optimized media.')
    return new Response('Image temporarily unavailable', { status: 503 })
  }
  const folder = process.env.OPTIMIZED_MEDIA_DIR || path.resolve('.optimized-media')
  const sourceUrl = `${cms.replace(/\/$/, '')}/api/media/file/${encodeURIComponent(filename.slice(0, -5))}`

  try {
    const head = await fetch(sourceUrl, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5_000) })
    if (head.status === 404) return new Response('Image not found', { status: 404 })
    if (!head.ok) throw new Error(`CMS answered ${head.status} for ${filename}`)
    const size = Number(head.headers.get('content-length') ?? 0)
    if (size > 12_000_000) return new Response('Image too large', { status: 413 })
    const target = path.join(folder, `${size}-${filename}`)

    let image: Buffer | null = await readFile(target).catch(() => null)
    if (!image) {
      let pending: Promise<Buffer> | undefined = generating.get(target)
      if (!pending) {
        if (generating.size >= 2) return new Response('Image temporarily unavailable', { status: 503, headers: { 'Retry-After': '5' } })
        pending = (async () => {
          const original = await fetch(sourceUrl, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
          if (!original.ok) throw new Error(`CMS answered ${original.status} for ${filename}`)
          const result = await modernImage(Buffer.from(await original.arrayBuffer()))
          await mkdir(folder, { recursive: true })
          const temporary = `${target}.${crypto.randomUUID()}.tmp`
          await writeFile(temporary, result)
          await rename(temporary, target)
          return result
        })().finally(() => generating.delete(target))
        generating.set(target, pending)
      }
      image = await pending
    }
    return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800', 'X-Content-Type-Options': 'nosniff' } })
  } catch (error) {
    console.error('Optimized media delivery failed', error)
    return new Response('Image temporarily unavailable', { status: 503 })
  }
}
