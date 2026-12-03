/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emits a self-contained server bundle at .next/standalone, which is what the
  // Docker runner stage copies. Harmless outside Docker: `npm start` is
  // unaffected and the normal build output is still produced.
  output: 'standalone',
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'cdn.simpleicons.org' },
    ],
  },
  // Service pages moved under /services when the catalogue grew from two
  // offers to eight. Permanent, so search engines carry the old rankings over.
  async redirects() {
    return [
      { source: '/connectivity', destination: '/services/connectivity', permanent: true },
      { source: '/voip', destination: '/services/unified-communications', permanent: true },
      // Dragon Guard was renamed HyperGuard in November 2026.
      { source: '/services/dragon-guard', destination: '/services/hyperguard', permanent: true },
      { source: '/services/voip', destination: '/services/unified-communications', permanent: true },
    ]
  },
  // In development the CMS paths are proxied the way nginx does in production,
  // so URLs are the same in both. CLOUDIA_URL is http://cms:8787 in compose.
  async rewrites() {
    if (process.env.NODE_ENV === 'production' || !process.env.CLOUDIA_URL) return []
    const cms = process.env.CLOUDIA_URL.replace(/\/$/, '')
    return [
      { source: '/admin', destination: `${cms}/admin` },
      { source: '/admin/:path*', destination: `${cms}/admin/:path*` },
      { source: '/api/media/:path*', destination: `${cms}/api/media/:path*` },
      { source: '/api/analytics-events', destination: `${cms}/api/analytics-events` },
    ]
  },
  experimental: {
    // Unmatched URLs outside the (site) group need an app-wide 404 document:
    // src/app/global-not-found.tsx.
    globalNotFound: true,
    optimizePackageImports: ['@phosphor-icons/react', 'motion'],
  },
}

export default nextConfig
