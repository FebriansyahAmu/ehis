import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Toast global satu pintu: <Toaster /> (ui/sonner) dipasang sekali di root layout, modul
  // memanggil fasad `toast` dari @/lib/ui/toastStore — bukan pustaka `sonner` langsung.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/sonner.tsx", "src/lib/ui/toastStore.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "sonner",
              message: 'Pakai `import { toast } from "@/lib/ui/toastStore"` (Toaster global sudah dipasang di root layout).',
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Kode hasil generate (Prisma client ±16 MB) — tak boleh di-lint: berat & bukan milik kita.
    "src/generated/**",
    // Cache/log lokal.
    ".codenpm/**",
    ".piper/**",
    "coverage/**",
  ]),
]);

export default eslintConfig;
