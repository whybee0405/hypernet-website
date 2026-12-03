/**
 * Security checks that run without a server: rich text rendering must never emit
 * script or unsafe links. Run with `npx tsx ops/security-check.ts`.
 *
 * Access control (enquiries unreadable, drafts never public, origin-checked
 * form posts) moved to CloudIA CMS with Payload; it is covered by the CMS's
 * own tests and by the live checks in docs/CLOUDIA-CMS.md.
 */
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { RichText } from '../src/components/site/RichText'

let checks = 0
const markup = renderToStaticMarkup(createElement(RichText, { data: { root: { children: [
  { type: 'heading', tag: 'script', children: [{ type: 'text', text: 'alert(1)' }] },
  ...['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', '//untrusted.example', '/\\untrusted.example'].map(url => ({ type: 'link', fields: { url }, children: [{ type: 'text', text: 'unsafe' }] })),
  { type: 'link', fields: { url: '/services' }, children: [{ type: 'text', text: 'safe' }] },
] } } as never }))
assert.ok(!markup.includes('<script')); assert.ok(!markup.includes('href="javascript:')); assert.ok(!markup.includes('href="data:')); assert.ok(!markup.includes('href="//')); assert.ok(markup.includes('href="/services"')); checks += 5
console.log(JSON.stringify({ passed: checks }))
