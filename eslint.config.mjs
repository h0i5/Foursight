// ESLint 9+ reads only flat config, and Next.js 16 dropped `next lint`, so the old
// .eslintrc.json was never read. This keeps the same rules it asked for.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
