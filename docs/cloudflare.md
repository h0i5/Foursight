# Running the site on Cloudflare Workers

The site can build for Cloudflare Workers with the OpenNext adapter (`@opennextjs/cloudflare`),
alongside the Vercel build. Nothing here changes production until the cutover.

```bash
npm run cf:build   # copies the card fonts to public/og-fonts, then builds .open-next/
npm run cf:dev     # build, then serve it locally with Wrangler on http://localhost:8787
```

What is different from Vercel:

- **Card fonts** (`app/og/lib/fonts.ts`): Workers have no disk, so the fonts are read from the
  Worker's static assets (`/og-fonts/*.ttf`) when the disk read fails.
- **No edge runtime exports**: OpenNext runs every route in one Worker on the Node.js runtime.
- **proxy.ts** runs as Node.js middleware, which OpenNext marks experimental on Cloudflare.
  The redirects work in local tests.
- **Prerendered pages** are read from static assets (`open-next.config.ts`). The site has no
  ISR pages; if one is added, switch to the KV or R2 incremental cache.
- **Images**: `/_next/image` serves images unresized until an Images binding is added.

`.github/workflows/cloudflare.yml` builds the branch and, once the repo has the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets, deploys it to a separate test Worker,
`foursight-site-preview`.
