import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Les photos sont déjà préparées en plusieurs tailles par src/services/photos.ts.
      "@next/next/no-img-element": "off",
      // Les textes sont en français : les apostrophes sont partout et ne posent aucun problème.
      "react/no-unescaped-entities": "off",
      // Un nom qui commence par « _ » est écarté volontairement.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
      "no-restricted-imports": ["error", { paths: [{ name: "zod", importNames: ["z"], message: "Importez z depuis @/outils/zod : ses réponses par défaut sont en français." }] }],
    },
  },
  { files: ["src/outils/zod.ts"], rules: { "no-restricted-imports": "off" } },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "donnees/**", "public/sw.js"]),
]);
