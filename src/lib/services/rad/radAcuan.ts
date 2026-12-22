// Blok JSONB Katalog Radiologi → acuan kerja di halaman detail order (murni). Isi JSONB dibaca longgar:
// kunci yang hilang/keliru jenisnya menjadi kosong, bukan galat. Satuan DRL disamakan dengan isian
// akuisisi: DAP Gy·cm² → mGy·cm², waktu fluoroskopi menit → detik.

import type { RadAcuanDTO, RadDrlDTO } from "@/lib/schemas/rad/radOrder";

type Objek = Record<string, unknown>;
const obj = (v: unknown): Objek => (v && typeof v === "object" && !Array.isArray(v) ? (v as Objek) : {});
const teks = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const angka = (v: unknown, kali = 1): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v * kali : null);

export function toAcuan(
  itemId: string,
  nama: string,
  k: { reportingTemplate: unknown; kontras: unknown; persiapan: unknown; drlReferensi: unknown },
): RadAcuanDTO {
  const kontras = obj(k.kontras);
  const persiapan = obj(k.persiapan);
  const d = obj(k.drlReferensi);
  const drl: RadDrlDTO = {
    ctdiVol: angka(d.ctdiVol),
    dlp: angka(d.dlp),
    dap: angka(d.dap, 1000),
    waktuFluoro: angka(d.waktuFluoroMenit, 60),
    doseEntrance: angka(d.entranceDose),
  };
  const jenis = teks(kontras.jenis);
  return {
    itemId,
    nama,
    temuan: teks(obj(k.reportingTemplate).templateTemuan),
    kontras: jenis && jenis !== "Tanpa"
      ? {
          jenis,
          dosisMl: angka(kontras.dosisMl),
          premedikasiBilaAlergi: kontras.premedikasiSteroidJikaAlergi === true,
          catatan: teks(kontras.catatan) || null,
        }
      : null,
    kontraindikasi: (Array.isArray(persiapan.kontraindikasi) ? persiapan.kontraindikasi : []).map(teks).filter(Boolean),
    instruksiPasien: teks(persiapan.instruksiPasien) || null,
    drl: Object.values(drl).some((v) => v !== null) ? drl : null,
  };
}
