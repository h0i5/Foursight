/**
 * PDF pages drawn in the browser with pdf.js, for filings. pdf.js is served from the site
 * itself (public/vendor/pdfjs) and loaded only when a filing preview or the viewer needs it,
 * so stock pages don't carry it.
 *
 * Files come through Foursight's server (filingFileUrl), which passes byte ranges on, so
 * only the start of a file and the pages drawn are downloaded.
 */
import { filingFileUrl } from "@/app/lib/api";

const BASE = "/vendor/pdfjs/4.10.38";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PdfDoc = { numPages: number; getPage: (n: number) => Promise<any>; destroy: () => Promise<void> };

let lib: Promise<any> | null = null;
function pdfjs() {
  // A plain import() of a public file, kept out of the bundler's reach.
  lib ??= (new Function("u", "return import(u)")(`${BASE}/pdf.min.mjs`) as Promise<any>).then((m) => {
    m.GlobalWorkerOptions.workerSrc = `${BASE}/pdf.worker.min.mjs`;
    return m;
  });
  return lib;
}

/** Opens a filing's PDF (an NSE archive link) for drawing, trying once more if the first try fails. */
export async function openFiling(url: string, chunk = 65536): Promise<PdfDoc> {
  try {
    return await load(url, chunk);
  } catch {
    await new Promise((r) => setTimeout(r, 1200));
    return load(url, chunk);
  }
}

async function load(url: string, chunk: number): Promise<PdfDoc> {
  const m = await pdfjs();
  return m.getDocument({
    url: filingFileUrl(url),
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: chunk,
    isEvalSupported: false,
    cMapUrl: `${BASE}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${BASE}/standard_fonts/`,
  }).promise;
}

/** Draws one page `width` CSS pixels wide (sharp on a 2x screen) as a JPEG data URL. */
export async function drawPage(doc: PdfDoc, n: number, width: number) {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: (width * 2) / base.width });
  const c = document.createElement("canvas");
  c.width = Math.round(vp.width);
  c.height = Math.round(vp.height);
  await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
  page.cleanup?.();
  return { src: c.toDataURL("image/jpeg", 0.84), aspect: base.height / base.width };
}

/** The text on a page, joined, for telling a covering letter from the filing itself. */
export async function pageText(doc: PdfDoc, n: number): Promise<string> {
  const page = await doc.getPage(n);
  const t = await page.getTextContent();
  return t.items.map((i: { str?: string }) => i.str ?? "").join(" ");
}
/* eslint-enable @typescript-eslint/no-explicit-any */
