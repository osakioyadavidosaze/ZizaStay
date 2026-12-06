import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: '**.supabase.in' },
    ],
  },
  experimental: {
    // Prevent the /_global-error prerender crash from aborting the entire build.
    // This is a Next.js 16 Turbopack bug where useContext is null during
    // static prerender of /_global-error. The page still works at runtime.
    prerenderEarlyExit: false,
  },
}

export default nextConfig
