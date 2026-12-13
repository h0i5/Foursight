// Preview only (branch readme-shots/hero-letter): the Spotmarket wordmark's lettering, tried on
// the hero headlines. Pressed paper: fine grain in the fill, a light top rim, a darker bottom rim
// and a soft shadow under the letters. The CSS in globals.css picks one of these by theme and
// only when <html data-letter> asks for it, so without it the headlines look as they do today.
export function LetterDefs() {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
      <defs>
        <Press id="fs-press-dark" rim={0.55} rimLow={0.32} drop={0.45} grain={0.16} />
        <Press id="fs-press-light" rim={0.28} rimLow={0.22} drop={0.14} grain={0.14} />
      </defs>
    </svg>
  );
}

function Press({ id, rim, rimLow, drop, grain }: { id: string; rim: number; rimLow: number; drop: number; grain: number }) {
  return (
    <filter id={id} x="-4%" y="-15%" width="108%" height="140%" colorInterpolationFilters="sRGB">
      {/* grain: grey noise added to the fill */}
      <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves={2} seed={7} stitchTiles="stitch" result="n" />
      <feColorMatrix in="n" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="ng" />
      <feComposite in="ng" in2="SourceGraphic" operator="arithmetic" k1={0} k2={grain} k3={1} k4={-grain / 2} result="g" />
      <feComposite in="g" in2="SourceAlpha" operator="in" result="fill" />
      {/* light top rim */}
      <feOffset in="SourceAlpha" dy={1.4} result="down" />
      <feComposite in="SourceAlpha" in2="down" operator="out" result="top" />
      <feGaussianBlur in="top" stdDeviation={0.45} result="topSoft" />
      <feFlood floodColor="#fff" floodOpacity={rim} />
      <feComposite in2="topSoft" operator="in" />
      <feComposite in2="SourceAlpha" operator="in" result="hi" />
      {/* darker bottom rim */}
      <feOffset in="SourceAlpha" dy={-1.6} result="up" />
      <feComposite in="SourceAlpha" in2="up" operator="out" result="bot" />
      <feGaussianBlur in="bot" stdDeviation={0.7} result="botSoft" />
      <feFlood floodColor="#000" floodOpacity={rimLow} />
      <feComposite in2="botSoft" operator="in" />
      <feComposite in2="SourceAlpha" operator="in" result="lo" />
      {/* soft shadow under the letters, and a tight one where they meet the page */}
      <feGaussianBlur in="SourceAlpha" stdDeviation={3} />
      <feOffset dy={4} result="dropBlur" />
      <feFlood floodColor="#000" floodOpacity={drop} />
      <feComposite in2="dropBlur" operator="in" result="drop" />
      <feGaussianBlur in="SourceAlpha" stdDeviation={0.6} />
      <feOffset dy={1.2} result="contactBlur" />
      <feFlood floodColor="#000" floodOpacity={drop * 0.8} />
      <feComposite in2="contactBlur" operator="in" result="contact" />
      <feMerge>
        <feMergeNode in="drop" />
        <feMergeNode in="contact" />
        <feMergeNode in="fill" />
        <feMergeNode in="hi" />
        <feMergeNode in="lo" />
      </feMerge>
    </filter>
  );
}
