// Resolver modul untuk skrip Node (.mts) yang memuat kode TS proyek apa adanya (Node 24 type stripping):
//   • `@/…`            → src/…   (alias tsconfig)
//   • `./x`, `../x`    → x.ts / x.tsx / x/index.ts  (impor tanpa ekstensi gaya bundler)
//   • `server-only`    → modul kosong (penjaga bundler Next; skrip server memang boleh memuatnya)
// Dipasang SEBELUM `await import()` modul proyek — impor statis sudah terselesaikan lebih dulu.

import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const AKHIRAN = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

function cariBerkas(dasar) {
  for (const a of AKHIRAN) {
    const p = dasar + a;
    if (existsSync(p) && statSync(p).isFile()) return pathToFileURL(p).href;
  }
  return null;
}

/** @param {string} root akar repo (folder yang berisi `src/`). */
export function pasangResolverTs(root) {
  const src = path.join(root, "src");
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "server-only") return { url: "data:text/javascript,export{}", shortCircuit: true };
      if (specifier.startsWith("@/")) {
        const url = cariBerkas(path.join(src, specifier.slice(2)));
        if (url) return { url, shortCircuit: true };
      }
      const relatif = specifier.startsWith("./") || specifier.startsWith("../");
      if (relatif && !path.extname(specifier) && context.parentURL?.startsWith("file:")) {
        const url = cariBerkas(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
        if (url) return { url, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
}
