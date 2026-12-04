import type { NextConfig } from 'next';

const configuredApiOrigin = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ||
  (process.env.NODE_ENV !== 'production' ? 'http://localhost:4000' : undefined);
if (process.env.NODE_ENV === 'production' && !configuredApiOrigin) {
  throw new Error('NEXT_PUBLIC_API_URL must be configured for production builds.');
}

const nextConfig: NextConfig = {
  devIndicators: { position: 'bottom-right' },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  async rewrites() {
    if (!configuredApiOrigin) return [];
    return [{
      source: '/api/:path*',
      destination: `${configuredApiOrigin}/api/:path*`,
    }];
  },
};

export default nextConfig;
