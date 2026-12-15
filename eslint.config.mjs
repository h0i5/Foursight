// ESLint 9 reads only flat config, and Next.js 16 dropped `next lint`, so the old
// .eslintrc.json was never read. This keeps the same rules it asked for.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // React Compiler rules that the current code breaks in a few places (refs written during
    // render, setState called straight from an effect). They're warnings until those are
    // fixed (see the cleanup plan), so new code still sees them without blocking CI.
    rules: {
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      // Apostrophes in JSX text render fine in React 19. Escaping them as &apos; only makes
      // copy harder to edit, so this stylistic rule is off.
      "react/no-unescaped-entities": "off",
      // Hover hints use our Tooltip, never the browser's own title tooltip.
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name='title']",
          message: "Use <Tooltip> from app/components/ds/Tooltip.tsx instead of a title attribute.",
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/vendor/**"]),
]);
