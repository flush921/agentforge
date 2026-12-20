import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  output: 'standalone',
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
