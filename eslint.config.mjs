import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  // The imported landing page keeps its original JavaScript conventions.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/*.js"]),
]);
