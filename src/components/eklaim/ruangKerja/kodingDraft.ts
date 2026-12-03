// Draf koding iDRG di ruang kerja (C-A06) — salinan lokal yang diubah koder sebelum disimpan ke E-Klaim.
// • Urutan diagnosa = urutan kirim; baris pertama = diagnosa utama (notasi C-T5 `#`, utama pertama).
// • Prosedur boleh berulang (kode sama = setting berbeda, `grupSetting`); jumlah = notasi `+N`.
// • `tandaDraft` membandingkan draf dengan koding tersimpan (deteksi "belum disimpan").
// Murni (tanpa React) — dipakai orkestrator, daftar kode, pra-cek, dan dialog.

import type { GroupingRunDTO, KlaimDetailDTO, KlaimTahap, ReferensiKodeDTO, SimpanKodingInput } from "@/lib/schemas/eklaim/klaim";

export type JenisKode = "dx" | "px";

export interface BarisKode {
  /** Kunci stabil di klien (bukan id server) — dipakai key React & fokus sesudah urut ulang. */
  kunci: string;
  jenis: JenisKode;
  kode: string;
  deskripsi: string;
  jumlah: number;
  /** Kode klinis RME asal (ICD WHO), null bila ditambah koder dari pencarian. */
  sumberKlinis: string | null;
  /** Kode IM tidak dikenal INA-CBG — perlu koding ulang sesudah import (E2101). */
  tidakBerlakuInacbg: boolean;
}

export interface DraftKoding {
  dx: BarisKode[];
  px: BarisKode[];
}

export const JENIS_LABEL: Record<JenisKode, { tunggal: string; jamak: string; sistem: string }> = {
  dx: { tunggal: "diagnosa", jamak: "Diagnosa", sistem: "ICD-10-IM" },
  px: { tunggal: "prosedur", jamak: "Prosedur", sistem: "ICD-9-CM-IM" },
};

/** Tahap yang masih boleh mengubah koding & grouping iDRG. */
export const TAHAP_KODING_IDRG: readonly KlaimTahap[] = ["Draft", "IdrgGrouped"];
/** Tahap yang boleh re-edit iDRG (sesudah final iDRG, sebelum final klaim). */
export const TAHAP_REEDIT_IDRG: readonly KlaimTahap[] = ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"];

let nomor = 0;
export const kunciBaru = () => `b${++nomor}`;

export function draftDari(k: KlaimDetailDTO): DraftKoding {
  const ambil = (jenis: JenisKode): BarisKode[] =>
    k.koding
      .filter((i) => i.sistem === "idrg" && i.jenis === jenis)
      .sort((a, b) => a.urutan - b.urutan)
      .map((i) => ({
        kunci: kunciBaru(),
        jenis,
        kode: i.kode,
        deskripsi: i.deskripsi,
        jumlah: i.jumlah,
        sumberKlinis: i.sumberKlinis,
        tidakBerlakuInacbg: false,
      }));
  return { dx: ambil("dx"), px: ambil("px") };
}

export function barisDariReferensi(r: ReferensiKodeDTO, sumberKlinis: string | null): BarisKode {
  return {
    kunci: kunciBaru(),
    jenis: r.jenis,
    kode: r.kode,
    deskripsi: r.deskripsi,
    jumlah: 1,
    sumberKlinis,
    tidakBerlakuInacbg: !r.berlakuInacbg,
  };
}

export function keInput(d: DraftKoding, expectedVersion: number): SimpanKodingInput {
  const peta = (b: BarisKode) => ({ kode: b.kode, jumlah: b.jenis === "dx" ? 1 : b.jumlah, sumberKlinis: b.sumberKlinis });
  return { diagnosa: d.dx.map(peta), prosedur: d.px.map(peta), expectedVersion };
}

/** Tanda isi draf (urutan + kode + jumlah) — sama = tidak ada perubahan. */
export function tandaDraft(d: DraftKoding): string {
  return [...d.dx, ...d.px].map((b) => `${b.jenis}:${b.kode}+${b.jenis === "dx" ? 1 : b.jumlah}`).join("#");
}

/** Setting ke-N untuk prosedur berulang (null bila kode hanya muncul sekali). */
export function settingKe(px: BarisKode[], i: number): number | null {
  const kode = px[i]?.kode;
  if (!kode || px.filter((b) => b.kode === kode).length < 2) return null;
  return px.slice(0, i + 1).filter((b) => b.kode === kode).length;
}

/** Notasi string E-Klaim (C-T5): `I21.0#E11.9` · `37.22#00.45+2`. */
export function notasi(baris: BarisKode[]): string {
  return baris.map((b) => (b.jenis === "px" && b.jumlah > 1 ? `${b.kode}+${b.jumlah}` : b.kode)).join("#");
}

export function pindah<T>(daftar: T[], dari: number, ke: number): T[] {
  if (ke < 0 || ke >= daftar.length || dari === ke) return daftar;
  const salin = [...daftar];
  const [x] = salin.splice(dari, 1);
  salin.splice(ke, 0, x);
  return salin;
}

// ── Grouping ────────────────────────────────────────────────

export const runIdrg = (k: KlaimDetailDTO) => k.grouping.filter((r) => r.sistem === "idrg");

/** Run stage 1 terakhir (dasar opsi top-up). */
export const stage1Terakhir = (k: KlaimDetailDTO): GroupingRunDTO | null => runIdrg(k).filter((r) => r.stage === 1).at(-1) ?? null;

/** Run terakhir iDRG (stage 2 bila top-up sudah diputuskan). */
export const runTerakhir = (k: KlaimDetailDTO): GroupingRunDTO | null => runIdrg(k).at(-1) ?? null;

/** Opsi top-up stage 1 belum diputuskan (stage 2 belum dijalankan). */
export function topupMenunggu(k: KlaimDetailDTO): boolean {
  const akhir = runTerakhir(k);
  return k.idrg !== null && akhir?.stage === 1 && akhir.opsi.length > 0;
}
