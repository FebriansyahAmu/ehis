import { Pill, UserRound, type LucideIcon } from "lucide-react";
import { MODULES, canSeeModule, getNav, visibleModules, type Can, type ModuleDescriptor } from "@/lib/navigation";
import { tabKlinis, type TabKerja } from "./aturanTab";

export interface LabelTab {
  utama: string;
  rinci: string | null;
  ikon: LucideIcon;
}

const UUID_PASIEN = /^pasien:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function kunciModul(tab: TabKerja): string {
  if (tab.id.startsWith("modul:")) return tab.id.slice("modul:".length);
  return tabKlinis(tab) ? "care" : "registration";
}

function halamanModul(modul: ModuleDescriptor, url: string): string | null {
  const alamat = url.split(/[?#]/, 1)[0];
  const cocok = getNav(modul.key)
    .flatMap((g) => g.items)
    .filter((i) => i.href !== modul.href && (alamat === i.href || alamat.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length);
  return cocok[0]?.label ?? null;
}

function noRmTab(tab: TabKerja): string | null {
  const kunci = tab.kunci.find((k) => !UUID_PASIEN.test(k));
  return kunci?.slice("pasien:".length) ?? null;
}

export function labelTab(tab: TabKerja, can: Can): LabelTab | null {
  const modul = MODULES.find((m) => m.key === kunciModul(tab));
  if (!modul || !canSeeModule(modul, can)) return null;
  if (tab.id.startsWith("modul:")) {
    return { utama: modul.label.replace(/^EHIS /, ""), rinci: halamanModul(modul, tab.url), ikon: modul.icon };
  }
  if (tabKlinis(tab)) return { utama: tab.pasien?.nama ?? "Resep pasien", rinci: tab.pasien?.noRm ?? null, ikon: Pill };
  return { utama: tab.pasien?.nama ?? "Pasien", rinci: tab.pasien?.noRm ?? noRmTab(tab), ikon: UserRound };
}

export const perluBilahTab = (can: Can): boolean => {
  const terlihat = visibleModules(can);
  return terlihat.length > 1 || terlihat.some((m) => m.key === "registration");
};
