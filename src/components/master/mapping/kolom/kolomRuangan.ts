import { unitTerdekat } from "@/lib/master/matriks/ruangan";
import type { UnitCategory } from "./kategoriRuangan";

export interface KolomRuangan {
  id: string;
  kode: string;
  nama: string;
  category: UnitCategory;
  unitId: string;
  unitNama: string;
}

export interface KelompokKolom<K extends KolomRuangan> {
  unitId: string;
  nama: string;
  jalur: string;
  isi: K[];
}

export function kelompokkanKolom<K extends KolomRuangan>(kolom: readonly K[], cari = ""): KelompokKolom<K>[] {
  const kata = cari.trim().toLowerCase();
  const kelompok = new Map<string, KelompokKolom<K>>();
  for (const k of kolom) {
    if (kata && !`${k.nama} ${k.kode} ${k.unitNama}`.toLowerCase().includes(kata)) continue;
    const ada = kelompok.get(k.unitId);
    if (ada) ada.isi.push(k);
    else kelompok.set(k.unitId, { unitId: k.unitId, nama: unitTerdekat(k.unitNama), jalur: k.unitNama, isi: [k] });
  }
  return [...kelompok.values()].sort((a, b) => a.jalur.localeCompare(b.jalur, "id"));
}

export function sembunyikan(tersembunyi: ReadonlySet<string>, kode: readonly string[], sembunyi: boolean): Set<string> {
  const hasil = new Set(tersembunyi);
  for (const k of kode) {
    if (sembunyi) hasil.add(k);
    else hasil.delete(k);
  }
  return hasil;
}

export function tampilkanHanya(kolom: readonly KolomRuangan[], kode: readonly string[]): Set<string> {
  const dipilih = new Set(kode);
  return new Set(kolom.filter((k) => !dipilih.has(k.kode)).map((k) => k.kode));
}
