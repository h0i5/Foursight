/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  // The link-preview cards read their font files at request time.
  outputFileTracingIncludes: {
    '/og/**': ['./app/og/fonts/*.ttf'],
  },
  async headers() {
    return [
      {
        // The service worker must never be served stale, or a fix to it could take a day to land.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
  images: {
    localPatterns: [
      {
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
