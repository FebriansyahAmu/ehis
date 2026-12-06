import "server-only";
import { redirect } from "next/navigation";
import { getServerActor, type Actor } from "@/lib/auth/actor";
import { navItemVisible, type Can, type NavGroup, type NavItem } from "@/lib/navigation";

// Guard SERVER per-MENU modul (pola requireCareService). `requireModule` di layout hanya memeriksa gerbang
// modul; guard ini menegakkan izin per menu (`perm` item nav) supaya halaman tidak terbuka hanya dengan
// mengetik URL. Single source = nav modul (lookup by href) → aturan IDENTIK dengan Sidebar & menu Beranda.
// Penegak utama tetap API (assertCan per route); ini benteng UI.

function itemByHref(nav: readonly NavGroup[], href: string): NavItem | undefined {
  for (const g of nav) {
    const found = g.items.find((it) => it.href === href);
    if (found) return found;
  }
  return undefined;
}

/** Pastikan actor boleh membuka menu `href` dari `nav`; bila tidak → `kembaliKe` (Beranda modul). */
export async function requireNavMenu(nav: readonly NavGroup[], href: string, kembaliKe: string): Promise<void> {
  const item = itemByHref(nav, href);
  if (!item?.perm) return; // Beranda / item tanpa perm → cukup gerbang modul

  let actor: Actor;
  try {
    actor = await getServerActor();
  } catch {
    redirect("/"); // tak ada sesi valid (enforce) → login
  }
  const can: Can = (r, a) => actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has(`${r}:${a}`);
  if (!navItemVisible(item, can)) redirect(kembaliKe);
}
