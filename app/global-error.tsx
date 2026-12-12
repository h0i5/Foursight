"use client";

/**
 * Shown only when the root layout itself fails, so it brings its own <html> and styles and
 * can't use the site's components or fonts. It copies the offline page (public/offline.html).
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta name="robots" content="noindex" />
        <title>Something went wrong · Foursight</title>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("theme")==="light")document.documentElement.className="light"}catch(e){}`,
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
:root{--bg:#0a0b0d;--fg:#fff;--muted:#8a919e;--brand:#3ecf8e;--brand-fg:#06140e;--soft:#1e2025}
.light{--bg:#fff;--fg:#0a0b0d;--muted:#5b616e;--brand:#037a68;--brand-fg:#fff;--soft:#f2f4f7}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:var(--bg);color:var(--fg);font:16px/1.5 Geist,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}
main{max-width:24rem}h1{font-size:1.875rem;line-height:1.2;font-weight:600;letter-spacing:-0.02em;margin:24px 0 0}
p{color:var(--muted);margin:12px 0 0}.row{margin-top:32px;display:flex;gap:12px;justify-content:center}
.btn{height:44px;padding:0 20px;border:0;border-radius:999px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;text-decoration:none}
.p{background:var(--brand);color:var(--brand-fg)}.s{background:var(--soft);color:var(--fg)}
.btn:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
svg .b{fill:var(--brand)}svg .i{fill:var(--brand-fg)}svg .is{stroke:var(--brand-fg)}`,
          }}
        />
      </head>
      <body>
        <main>
          <svg width="48" height="48" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="50" className="b" />
            <polyline points="20,70 40,50 54,66 80,38" fill="none" className="is" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            <g className="i">
              <circle cx="50" cy="40" r="4.6" />
              <circle cx="59.5" cy="40" r="4.6" />
              <rect x="50" y="35.6" width="9.5" height="5" />
              <rect x="47.8" y="31.4" width="4.4" height="4.4" />
              <rect x="57.3" y="31.4" width="4.4" height="4.4" />
            </g>
            <g className="b">
              <circle cx="50" cy="40.6" r="2" />
              <circle cx="59.5" cy="40.6" r="2" />
            </g>
          </svg>
          <h1>Something went wrong</h1>
          <p>Foursight hit an error. Your account and orders are fine.</p>
          <div className="row">
            <button type="button" className="btn p" onClick={reset}>
              Try again
            </button>
            {/* A full page load, since the app itself failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="btn s">
              Go home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
