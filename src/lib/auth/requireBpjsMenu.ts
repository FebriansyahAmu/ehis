import "server-only";
import { bpjsNav } from "@/lib/navigation";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";

// Guard SERVER per-MENU modul EHIS BPJS. `requireModule("bpjs")` di layout hanya memeriksa `bpjs.view`
// (boleh melihat modul); guard ini menegakkan izin per menu (bpjs.sep, bpjs.aplicares, …) lewat
// `requireNavMenu` — single source = bpjsNav, aturan IDENTIK dengan Sidebar & menu Beranda.

/** Pastikan actor boleh membuka menu BPJS `href`; bila tidak → kembali ke Beranda BPJS. */
export function requireBpjsMenu(href: string): Promise<void> {
  return requireNavMenu(bpjsNav, href, "/ehis-bpjs");
}
