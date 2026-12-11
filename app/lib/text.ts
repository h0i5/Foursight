/** "RELIANCE INDUSTRIES LIMITED" → "Reliance Industries" */
export function titleCase(s: string) {
  return s
    .replace(/\b(limited|ltd\.?)$/i, "")
    .trim()
    .toLowerCase()
    // Capitalise after a space or bracket only, so "Dr. Reddy's" keeps its lowercase s.
    .replace(/(^|[\s(&/-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(Ltd|Llp|Ii|Iii)\b/g, (m) => m.toUpperCase());
}
