import { UserRound, type LucideIcon } from "lucide-react";
import { MODULES, canSeeModule, getNav, visibleModules, type Can, type ModuleDescriptor } from "@/lib/navigation";
import type { TabKerja } from "./aturanTab";

export interface LabelTab {
  utama: string;
  rinci: string | null;
  ikon: LucideIcon;
}

const UUID_PASIEN = /^pasien:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const modulTab = (tab: TabKerja): ModuleDescriptor | undefined =>
  MODULES.find((m) => m.key === (tab.id.startsWith("modul:") ? tab.id.slice("modul:".length) : "registration"));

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
  const modul = modulTab(tab);
  if (!modul || !canSeeModule(modul, can)) return null;
  if (tab.id.startsWith("modul:")) {
    return { utama: modul.label.replace(/^EHIS /, ""), rinci: halamanModul(modul, tab.url), ikon: modul.icon };
  }
  return { utama: tab.pasien?.nama ?? "Pasien", rinci: tab.pasien?.noRm ?? noRmTab(tab), ikon: UserRound };
}

export const perluBilahTab = (can: Can): boolean => {
  const terlihat = visibleModules(can);
  return terlihat.length > 1 || terlihat.some((m) => m.key === "registration");
};
