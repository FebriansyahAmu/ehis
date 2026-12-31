import { BedDouble, FlaskConical, HeartPulse, Pill, Radiation, Siren, Stethoscope, UserRound, type LucideIcon } from "lucide-react";
import { MODULES, canSeeModule, getNav, visibleModules, type Can, type ModuleDescriptor } from "@/lib/navigation";
import { tabKlinis, unitKlinis, type TabKerja } from "./aturanTab";

export interface LabelTab {
  utama: string;
  rinci: string | null;
  ikon: LucideIcon;
}

const UNIT_KLINIS: Record<string, { nama: string; ikon: LucideIcon }> = {
  igd: { nama: "IGD", ikon: Siren },
  "rawat-inap": { nama: "Rawat Inap", ikon: BedDouble },
  intensif: { nama: "Intensif", ikon: HeartPulse },
  "rawat-jalan": { nama: "Rawat Jalan", ikon: Stethoscope },
  farmasi: { nama: "Farmasi", ikon: Pill },
  laboratorium: { nama: "Lab", ikon: FlaskConical },
  radiologi: { nama: "Radiologi", ikon: Radiation },
};

const MODUL_BERPASIEN = ["registration", "care"];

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

function labelKlinis({ pasien }: TabKerja, { nama, ikon }: { nama: string; ikon: LucideIcon }): LabelTab {
  if (!pasien) return { utama: nama, rinci: null, ikon };
  return { utama: pasien.nama ?? pasien.noRm, rinci: pasien.nama ? `${nama} · ${pasien.noRm}` : nama, ikon };
}

export function labelTab(tab: TabKerja, can: Can): LabelTab | null {
  const modul = MODULES.find((m) => m.key === kunciModul(tab));
  if (!modul || !canSeeModule(modul, can)) return null;
  if (tab.id.startsWith("modul:")) {
    return { utama: modul.label.replace(/^EHIS /, ""), rinci: halamanModul(modul, tab.url), ikon: modul.icon };
  }
  const klinis = UNIT_KLINIS[unitKlinis(tab) ?? ""];
  if (klinis) return labelKlinis(tab, klinis);
  return { utama: tab.pasien?.nama ?? "Pasien", rinci: tab.pasien?.noRm ?? noRmTab(tab), ikon: UserRound };
}

export const perluBilahTab = (can: Can): boolean => {
  const terlihat = visibleModules(can);
  return terlihat.length > 1 || terlihat.some((m) => MODUL_BERPASIEN.includes(m.key));
};
