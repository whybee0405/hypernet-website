'use server'

import { headers } from 'next/headers'
import { isIP } from 'node:net'
import { redirect } from 'next/navigation'
import { allowLeadAttempt } from '@/lib/lead-rate-limit'

export type LeadState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  errors?: Partial<Record<'name' | 'email' | 'phone' | 'interest', string>>
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const INTERESTS = [
  'connectivity',
  'voip',
  'both',
  'cloudpath',
  'unified-communications',
  'contact-centre',
  'secure-business',
  'hyperguard',
  'integration-suite',
  'other',
] as const

const clean = (value: FormDataEntryValue | null) =>
  typeof value === 'string' ? value.trim() : ''

/**
 * Stores the enquiry in the CMS's private `leads` form over the Docker network.
 *
 * nginx does not forward /api/leads, so this action is the only way in. The CMS
 * checks the origin against the site's domains, validates the fields again,
 * throttles per visitor (keyed on the X-Forwarded-For we pass, trusted because
 * TRUST_PROXY=1 in cloudia/cms.env), and never returns submissions through any
 * read API.
 */
async function storeLead(data: Record<string, string | undefined>): Promise<void> {
  const cms = process.env.CLOUDIA_URL
  const site = process.env.NEXT_PUBLIC_SERVER_URL
  if (!cms || !site) throw new Error('CLOUDIA_URL and NEXT_PUBLIC_SERVER_URL must be set to store enquiries.')
  const visitor = (await headers()).get('x-real-ip') || ''
  const response = await fetch(`${cms.replace(/\/$/, '')}/api/leads`, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Origin: new URL(site).origin,
      ...(isIP(visitor) ? { 'X-Forwarded-For': visitor } : {}),
    },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(`CMS refused the enquiry: ${response.status} ${body.slice(0, 300)}`)
  }
}

export async function submitLead(_previous: LeadState, formData: FormData): Promise<LeadState> {
  if (!(await allowLeadAttempt())) {
    return { status: 'error', message: 'Too many attempts. Please wait a few minutes, call 010 013 3100 or email info@hypernet.co.za.' }
  }

  // Honeypot. Real people never fill a field they cannot see.
  if (clean(formData.get('company_website'))) {
    redirect('/thank-you')
  }

  const name = clean(formData.get('name'))
  const business = clean(formData.get('business'))
  const email = clean(formData.get('email'))
  const phone = clean(formData.get('phone'))
  const interest = clean(formData.get('interest'))
  const message = clean(formData.get('message'))
  const source = clean(formData.get('source')) || 'unknown'

  const errors: LeadState['errors'] = {}

  if (name.length < 2 || name.length > 100) errors.name = 'Please enter your name.'
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.email = 'Please enter a valid email address.'
  if (phone.length > 40 || phone.replace(/\D/g, '').length < 9) errors.phone = 'Please enter a valid phone number.'
  if (!INTERESTS.includes(interest as (typeof INTERESTS)[number])) {
    errors.interest = 'Please choose a service.'
  }

  if (business.length > 200 || message.length > 5000 || source.length > 200) {
    return { status: 'error', message: 'Please keep the business name under 200 characters and your message under 5,000 characters.' }
  }

  if (Object.keys(errors).length > 0) {
    return {
      status: 'error',
      message: 'Please check the highlighted fields.',
      errors,
    }
  }

  try {
    await storeLead({
      name,
      business: business || undefined,
      email,
      phone,
      interest,
      message: message || undefined,
      source,
    })
  } catch (error) {
    console.error('Lead submission failed', error)
    return {
      status: 'error',
      message:
        'Your message could not be sent. Please try again, call 010 013 3100 or email info@hypernet.co.za.',
    }
  }
  redirect('/thank-you')
}
