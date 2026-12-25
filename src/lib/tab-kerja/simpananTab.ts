import { useSyncExternalStore } from "react";
import { buangDrafTab, daftarDraf } from "@/lib/draf/simpananDraf";
import {
  bacaSimpanan, buangTab, catatAlamat, kenaliPasien, namaiTab, tulisSimpanan, type PasienTab, type TabKerja,
} from "./aturanTab";

const KUNCI = "ehis.tab-kerja";
const KOSONG: readonly TabKerja[] = [];

let tabs: readonly TabKerja[] | null = null;
const pendengar = new Set<() => void>();

function muat(): readonly TabKerja[] {
  try {
    return bacaSimpanan(sessionStorage.getItem(KUNCI));
  } catch {
    return KOSONG;
  }
}

function simpan(isi: readonly TabKerja[]): void {
  try {
    sessionStorage.setItem(KUNCI, tulisSimpanan(isi));
  } catch {
    return;
  }
}

function ambil(): readonly TabKerja[] {
  tabs ??= muat();
  return tabs;
}

function ubah(aturan: (lama: readonly TabKerja[]) => readonly TabKerja[]): void {
  const baru = aturan(ambil());
  if (baru === tabs) return;
  tabs = baru;
  simpan(baru);
  pendengar.forEach((kabari) => kabari());
}

function langganan(kabari: () => void): () => void {
  pendengar.add(kabari);
  return () => pendengar.delete(kabari);
}

export function bukaTab(url: string): void {
  const berdraf = new Set(daftarDraf().map((d) => d.tab));
  ubah((t) => catatAlamat(t, url, Date.now(), berdraf));
}

export function tutupTab(tab: TabKerja): void {
  buangDrafTab(tab.kunci);
  ubah((t) => buangTab(t, tab.id));
}

export const kenalkanPasien = (pasienId: string, pasien: PasienTab): void => ubah((t) => kenaliPasien(t, pasienId, pasien));

export const kenalkanTab = (url: string, pasien: PasienTab): void => ubah((t) => namaiTab(t, url, pasien));

export const useTabKerja = (): readonly TabKerja[] => useSyncExternalStore(langganan, ambil, () => KOSONG);
