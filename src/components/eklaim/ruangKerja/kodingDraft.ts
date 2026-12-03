// Draf koding di ruang kerja — iDRG (C-A06) dan INA-CBG (C-A10) — salinan lokal yang diubah koder sebelum
// disimpan ke E-Klaim.
// • Urutan diagnosa = urutan kirim; baris pertama = diagnosa utama (notasi C-T5 `#`, utama pertama).
// • Prosedur boleh berulang (kode sama = setting berbeda, `grupSetting`); jumlah = notasi `+N`.
// • `tandaDraft` membandingkan draf dengan koding tersimpan (deteksi "belum disimpan").
// • `tidakBerlakuInacbg` dari server (`imTidakBerlaku`): baris iDRG = info (kode IM tak dikenal INA-CBG, diganti
//   sesudah import) · baris INA-CBG hasil import (E2101) = harus diganti sebelum grouping.
// Murni (tanpa React) — dipakai orkestrator, daftar kode, pra-cek, dan dialog.

import type { GroupingRunDTO, KlaimDetailDTO, KlaimTahap, ReferensiKodeDTO, SimpanKodingInput } from "@/lib/schemas/eklaim/klaim";

export type JenisKode = "dx" | "px";
export type SistemKoding = "idrg" | "inacbg";

export interface BarisKode {
  /** Kunci stabil di klien (bukan id server) — dipakai key React & fokus sesudah urut ulang. */
  kunci: string;
  jenis: JenisKode;
  kode: string;
  deskripsi: string;
  jumlah: number;
  /**
   * iDRG: kode klinis RME asal (ICD WHO). INA-CBG: kode iDRG asal (sama = hasil import, beda = pengganti
   * kode IM). null = ditambah koder dari pencarian.
   */
  sumberKlinis: string | null;
  /** Kode IM tidak dikenal INA-CBG (E2101) — iDRG: perlu koding ulang sesudah import; INA-CBG: harus diganti. */
  tidakBerlakuInacbg: boolean;
}

export interface DraftKoding {
  dx: BarisKode[];
  px: BarisKode[];
}

type LabelJenis = { tunggal: string; jamak: string; sistem: string };

export const LABEL_JENIS: Record<SistemKoding, Record<JenisKode, LabelJenis>> = {
  idrg: {
    dx: { tunggal: "diagnosa", jamak: "Diagnosa", sistem: "ICD-10-IM" },
    px: { tunggal: "prosedur", jamak: "Prosedur", sistem: "ICD-9-CM-IM" },
  },
  inacbg: {
    dx: { tunggal: "diagnosa", jamak: "Diagnosa", sistem: "ICD-10 2010" },
    px: { tunggal: "prosedur", jamak: "Prosedur", sistem: "ICD-9-CM 2010" },
  },
};
export const JENIS_LABEL = LABEL_JENIS.idrg;

export const NAMA_SISTEM: Record<SistemKoding, string> = { idrg: "iDRG", inacbg: "INA-CBG" };

/** Tahap yang masih boleh mengubah koding & grouping per sistem. */
export const TAHAP_KODING: Record<SistemKoding, readonly KlaimTahap[]> = {
  idrg: ["Draft", "IdrgGrouped"],
  inacbg: ["InacbgKoding", "InacbgGrouped"],
};
/** Tahap yang boleh re-edit (sesudah final sistem itu, sebelum final klaim). */
export const TAHAP_REEDIT: Record<SistemKoding, readonly KlaimTahap[]> = {
  idrg: ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"],
  inacbg: ["InacbgFinal"],
};

let nomor = 0;
export const kunciBaru = () => `b${++nomor}`;

export function draftDari(k: KlaimDetailDTO, sistem: SistemKoding = "idrg"): DraftKoding {
  const ambil = (jenis: JenisKode): BarisKode[] =>
    k.koding
      .filter((i) => i.sistem === sistem && i.jenis === jenis)
      .sort((a, b) => a.urutan - b.urutan)
      .map((i) => ({
        kunci: kunciBaru(),
        jenis,
        kode: i.kode,
        deskripsi: i.deskripsi,
        jumlah: i.jumlah,
        sumberKlinis: i.sumberKlinis,
        tidakBerlakuInacbg: i.imTidakBerlaku,
      }));
  return { dx: ambil("dx"), px: ambil("px") };
}

/** Kode IM berawalan sama dengan kategori 1 digit lebih pendek, mis. "E11.52" → "E11.5", "W19.9" → "W19". */
export const awalanPadanan = (kode: string) => kode.replace(/\d$/, "").replace(/\.$/, "");

export function barisDariReferensi(r: ReferensiKodeDTO, sumberKlinis: string | null): BarisKode {
  return {
    kunci: kunciBaru(),
    jenis: r.jenis,
    kode: r.kode,
    deskripsi: r.deskripsi,
    jumlah: 1,
    sumberKlinis,
    tidakBerlakuInacbg: r.sistem === "idrg" && !r.berlakuInacbg,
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

export const hasilSistem = (k: KlaimDetailDTO, sistem: SistemKoding) => (sistem === "idrg" ? k.idrg : k.inacbg);

export const runSistem = (k: KlaimDetailDTO, sistem: SistemKoding = "idrg") => k.grouping.filter((r) => r.sistem === sistem);

/** Run stage 1 terakhir (dasar opsi top-up / special CMG). */
export const stage1Terakhir = (k: KlaimDetailDTO, sistem: SistemKoding = "idrg"): GroupingRunDTO | null =>
  runSistem(k, sistem).filter((r) => r.stage === 1).at(-1) ?? null;

/** Run terakhir (stage 2 bila opsi sudah diputuskan). */
export const runTerakhir = (k: KlaimDetailDTO, sistem: SistemKoding = "idrg"): GroupingRunDTO | null => runSistem(k, sistem).at(-1) ?? null;

/** Opsi stage 1 (top-up iDRG / special CMG INA-CBG) belum diputuskan — stage 2 belum dijalankan. */
export function opsiMenunggu(k: KlaimDetailDTO, sistem: SistemKoding = "idrg"): boolean {
  const akhir = runTerakhir(k, sistem);
  return hasilSistem(k, sistem) !== null && akhir?.stage === 1 && akhir.opsi.length > 0;
}

/** Jumlah kode IM di koding INA-CBG tersimpan yang belum diganti (E2101). */
export const imTersisa = (k: KlaimDetailDTO) => k.koding.filter((i) => i.sistem === "inacbg" && i.imTidakBerlaku).length;
