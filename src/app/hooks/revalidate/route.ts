import { revalidatePath } from 'next/cache'
import { verifyCloudiaSignature } from '@cloudia-cms/client/next'

export const runtime = 'nodejs'

/**
 * CMS publish webhook.
 *
 * Every public page is prerendered, so a published edit is invisible until
 * something invalidates it. The CMS calls this route on the Docker network
 * (http://web:3000/hooks/revalidate, set under Integrations in the dashboard)
 * after every publish, unpublish or delete. nginx returns 404 for /hooks/ from
 * outside, and the body must carry a valid HMAC from the site's signing secret.
 *
 * The whole site is revalidated rather than mapped path by path: it has about
 * thirty pages, the home page and footer read most models, and a missed path
 * would leave stale content up with no sign of it.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CLOUDIA_WEBHOOK_SECRET
  if (!secret) {
    console.error('CLOUDIA_WEBHOOK_SECRET is not set; refusing CMS webhook.')
    return Response.json({ error: 'Not configured' }, { status: 503 })
  }

  const body = await request.text()
  const valid = await verifyCloudiaSignature(secret, body, request.headers.get('x-cloudia-signature'))
  if (!valid) return Response.json({ error: 'Invalid signature' }, { status: 401 })

  let event = 'unknown'
  try {
    event = String((JSON.parse(body) as { event?: unknown }).event ?? 'unknown')
  } catch {
    return Response.json({ error: 'Invalid payload' }, { status: 400 })
  }

  // A test delivery proves the wiring without purging anything, and an enquiry
  // (form.submitted) changes no page.
  if (event !== 'test' && !event.startsWith('form.')) revalidatePath('/', 'layout')
  return Response.json({ ok: true, event })
}
