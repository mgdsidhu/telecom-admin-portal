import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Ignore backend build artifacts
    "backend/build/**",
    // Ignore coverage reports
    "coverage/**",
  ]),
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "no-restricted-globals": [
        "error",
        {
          name: "alert",
          message: "Use AlertDialog from @/components/ui/alert-dialog instead of native alert().",
        },
        {
          name: "confirm",
          message: "Use AlertDialog from @/components/ui/alert-dialog instead of native confirm().",
        },
        {
          name: "prompt",
          message: "Use Dialog from @/components/ui/dialog instead of native prompt().",
        },
      ],
    },
  },
  // Restrict useEffect in app pages (but not in hooks, UI primitives, providers, or reusable components)
  {
    files: ["app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["useEffect"],
              message:
                "useEffect is discouraged in pages. Move data fetching to hooks or use React Server Components.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "app/**/*.{ts,tsx}",
      "components/**/*.{ts,tsx}",
      "hooks/**/*.{ts,tsx}",
      "lib/**/*.{ts,tsx}",
    ],
    ignores: ["components/ui/**"],
    rules: {
      complexity: ["error", { max: 20, variant: "classic" }],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
  ...[
    { files: ["lib/**/*.{ts,tsx}"], forbidden: ["app", "components", "hooks"] },
    { files: ["hooks/**/*.{ts,tsx}"], forbidden: ["app", "components"] },
    { files: ["components/**/*.{ts,tsx}"], forbidden: ["app"] },
  ].map(({ files, forbidden }) => ({
    files,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `ImportExpression[source.value=/(^|\\u002F)(${forbidden.join("|")})(\\u002F|$)/]`,
          message: "Dynamic imports must follow the same layer boundaries as static imports.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: forbidden.flatMap((layer) => [
                `@/${layer}`,
                `@/${layer}/**`,
                `**/${layer}/**`,
              ]),
              message:
                "Keep dependencies flowing from pages to components/hooks to lib, not back up.",
            },
          ],
        },
      ],
    },
  })),
])

export default eslintConfig
