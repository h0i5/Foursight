// Pages that also have a Markdown version for agents, served from app/md.
const MD_PAGES = ['/stocks', '/stocks/:symbol', '/indices/:slug', '/topmovers', '/credits', '/signup', '/login'];
const WANTS_MD = [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }];

// Tells agents where Foursight's API, MCP server and docs are (RFC 8288).
const AGENT_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
  '</llms.txt>; rel="service-doc"; type="text/markdown"',
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"',
  '</index.md>; rel="alternate"; type="text/markdown"',
].join(', ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  // The link-preview cards read their font files at request time.
  outputFileTracingIncludes: {
    '/og/**': ['./app/og/fonts/*.ttf'],
  },
  async redirects() {
    // Top movers is part of Explore now; old links and search results land on its movers.
    return [{ source: '/topmovers', destination: '/stocks#movers', permanent: true }];
  },
  async rewrites() {
    return {
      // Before pages, so an agent asking for Markdown gets it instead of the HTML page.
      beforeFiles: [
        { source: '/', has: WANTS_MD, destination: '/md' },
        ...MD_PAGES.map((source) => ({ source, has: WANTS_MD, destination: `/md${source}` })),
        { source: '/index.md', destination: '/md' },
        ...MD_PAGES.map((source) => ({ source: `${source}.md`, destination: `/md${source}` })),
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/',
        headers: [
          { key: 'Link', value: AGENT_LINKS },
          { key: 'Vary', value: 'Accept' },
        ],
      },
      ...MD_PAGES.map((source) => ({ source, headers: [{ key: 'Vary', value: 'Accept' }] })),
      {
        // An app's approval page must never be framed by another site (clickjacking).
        source: '/connect',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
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
    // Company logos, for the link-preview cards (app/og/lib/data.ts).
    remotePatterns: [
      {
        protocol: 'https',
        hostname: new URL(process.env.NEXT_PUBLIC_ASSETS_URL ?? 'https://assets.foursight.harshiyer.in').hostname,
        pathname: '/logos/**',
      },
    ],
  },
};

export default nextConfig;
