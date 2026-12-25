// Tipe, label & logika murni tab Update SEP: SEP tersimpan ⇄ isian, daftar perubahan
// (sebelum → sesudah) untuk dialog konfirmasi, dan validasi klien (cermin aturan server
// updateSepService / Zod UpdateSepInput).

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { pasangPerubahan, samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { SepDTO } from "@/lib/schemas/kunjungan";
import type { UpdateSepInput } from "@/lib/schemas/sep/updateSep";
import { getIcdName, type IcdOption } from "../rujukan/rujukanTypes";

export interface FormSep {
  noSep: string;
  naikKelas: boolean;
  klsRawatNaik: string;
  pembiayaan: string;
  penanggungJawab: string;
  diagAwal: IcdOption | null;
  poliEksekutif: boolean;
  dpjpLayan: string;
  noTelp: string;
  catatan: string;
  cob: boolean;
  katarak: boolean;
}

export type MedanSep = Exclude<keyof FormSep, "noSep">;

export const MEDAN_NAIK_KELAS: readonly MedanSep[] = ["naikKelas", "klsRawatNaik", "pembiayaan", "penanggungJawab"];
export const DRAF_UPDATE_SEP = jenisDraf<IsianBerdasar<FormSep>>("update-sep", "Perubahan SEP");
export const KEPALA_UPDATE_SEP = { judul: "Update SEP", keterangan: "Perbarui SEP terbit untuk kunjungan" };

export const pasangSep = (isi: IsianBerdasar<FormSep>, terbaru: FormSep): FormSep =>
  isi.dasar.noSep === terbaru.noSep ? pasangPerubahan(isi, terbaru, [MEDAN_NAIK_KELAS]) : terbaru;

export const MAKS_CATATAN = 200;

export const KLS_HAK_LABEL: Record<string, string> = { "1": "Kelas 1", "2": "Kelas 2", "3": "Kelas 3" };

export const KLS_NAIK_OPTS = [
  { value: "1", label: "VVIP" },
  { value: "2", label: "VIP" },
  { value: "3", label: "Kelas 1" },
  { value: "4", label: "Kelas 2" },
  { value: "5", label: "Kelas 3" },
  { value: "6", label: "ICCU" },
  { value: "7", label: "ICU" },
  { value: "8", label: "Di atas Kelas 1" },
] as const;

export const PEMBIAYAAN_OPTS = [
  { value: "1", label: "Pribadi", ket: "pasien / keluarga" },
  { value: "2", label: "Pemberi kerja", ket: "perusahaan" },
  { value: "3", label: "Asuransi tambahan", ket: "asuransi kesehatan lain" },
] as const;

export const JNS_LABEL: Record<string, string> = { RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };
export const TUJUAN_LABEL: Record<string, string> = { Normal: "Normal", Prosedur: "Prosedur", KonsulDokter: "Konsul dokter" };

export const STATUS_SEP: Record<string, { label: string; tone: BadgeTone }> = {
  Terbit: { label: "Terbit", tone: "emerald" },
  Draft: { label: "Draf", tone: "slate" },
  Gagal: { label: "Gagal terbit", tone: "rose" },
  Batal: { label: "Dibatalkan", tone: "rose" },
};

const labelDari = (opts: readonly { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label ?? "";

/** "I10 · Hipertensi esensial" — nama dilewati bila tak dikenal (sama dengan kode). */
export const labelDx = (o: IcdOption | null) => (!o ? "" : o.name && o.name !== o.code ? `${o.code} · ${o.name}` : o.code);

/** SEP tersimpan → isian form. */
export function dariSep(sep: SepDTO): FormSep {
  return {
    noSep: sep.noSep ?? "",
    naikKelas: sep.naikKelas,
    klsRawatNaik: sep.klsRawatNaik ?? "",
    pembiayaan: sep.pembiayaan ?? "",
    penanggungJawab: sep.penanggungJawab ?? "",
    diagAwal: sep.diagAwal ? { code: sep.diagAwal, name: getIcdName(sep.diagAwal) } : null,
    poliEksekutif: sep.poliEksekutif,
    dpjpLayan: sep.dpjpLayan ?? "",
    noTelp: sep.noTelp ?? "",
    catatan: sep.catatan ?? "",
    cob: sep.cob,
    katarak: sep.katarak,
  };
}

/** No. telepon diketik dengan spasi/strip → angka saja (+ boleh di depan). */
export const rapikanTelp = (s: string) => s.replace(/[\s\-().]/g, "");

/** Isian → body PATCH (server tetap memvalidasi ulang). */
export function keInput(f: FormSep, version: number, ranap: boolean): UpdateSepInput {
  const naik = ranap && f.naikKelas;
  return {
    version,
    naikKelas: naik,
    klsRawatNaik: naik ? (f.klsRawatNaik as UpdateSepInput["klsRawatNaik"]) : null,
    pembiayaan: naik ? (f.pembiayaan as UpdateSepInput["pembiayaan"]) : null,
    penanggungJawab: naik && f.pembiayaan !== "1" ? f.penanggungJawab.trim() || null : null,
    diagAwal: f.diagAwal?.code ?? "",
    poliEksekutif: !ranap && f.poliEksekutif,
    dpjpLayan: ranap ? null : f.dpjpLayan || null,
    noTelp: rapikanTelp(f.noTelp),
    catatan: f.catatan.trim() || null,
    cob: f.cob,
    katarak: f.katarak,
  };
}

/** Normalisasi untuk perbandingan (isian yang setara dianggap tidak berubah). */
function kunci(f: FormSep, ranap: boolean) {
  const naik = ranap && f.naikKelas;
  return {
    naikKelas: naik,
    klsRawatNaik: naik ? f.klsRawatNaik : "",
    pembiayaan: naik ? f.pembiayaan : "",
    penanggungJawab: naik && f.pembiayaan !== "1" ? f.penanggungJawab.trim() : "",
    diagAwal: f.diagAwal?.code ?? "",
    poliEksekutif: !ranap && f.poliEksekutif,
    dpjpLayan: ranap ? "" : f.dpjpLayan,
    noTelp: rapikanTelp(f.noTelp),
    catatan: f.catatan.trim(),
    cob: f.cob,
    katarak: f.katarak,
  };
}

export const samaSep = (a: FormSep, b: FormSep, ranap: boolean): boolean => samaIsi(kunci(a, ranap), kunci(b, ranap));

export interface BarisBeda {
  medan: MedanSep;
  label: string;
  sebelum: string;
  sesudah: string;
}

/** Daftar perubahan isian dibanding SEP tersimpan (urutan = urutan tampil). */
export function daftarBeda(awal: FormSep, kini: FormSep, ranap: boolean, namaDpjp: (kode: string) => string): BarisBeda[] {
  const a = kunci(awal, ranap);
  const b = kunci(kini, ranap);
  const ya = (v: boolean) => (v ? "Ya" : "Tidak");
  const kelas = (x: typeof a) =>
    x.naikKelas ? `Naik ke ${labelDari(KLS_NAIK_OPTS, x.klsRawatNaik) || "—"} · ${labelDari(PEMBIAYAAN_OPTS, x.pembiayaan) || "—"}${x.penanggungJawab ? ` (${x.penanggungJawab})` : ""}` : "Sesuai hak kelas";
  const baris: BarisBeda[] = [];
  const tambah = (medan: MedanSep, label: string, s1: string, s2: string) => {
    if (s1 !== s2) baris.push({ medan, label, sebelum: s1 || "—", sesudah: s2 || "—" });
  };
  if (ranap) tambah("naikKelas", "Kelas rawat", kelas(a), kelas(b));
  if (a.diagAwal !== b.diagAwal) tambah("diagAwal", "Diagnosa awal", labelDx(awal.diagAwal), labelDx(kini.diagAwal));
  if (!ranap) {
    tambah("dpjpLayan", "DPJP pelayanan", a.dpjpLayan ? namaDpjp(a.dpjpLayan) : "", b.dpjpLayan ? namaDpjp(b.dpjpLayan) : "");
    tambah("poliEksekutif", "Poli eksekutif", ya(a.poliEksekutif), ya(b.poliEksekutif));
  }
  tambah("noTelp", "No. telepon", a.noTelp, b.noTelp);
  tambah("catatan", "Catatan", a.catatan, b.catatan);
  tambah("cob", "COB (asuransi lain)", ya(a.cob), ya(b.cob));
  tambah("katarak", "Kasus katarak", ya(a.katarak), ya(b.katarak));
  return baris;
}

export type GalatSep = Partial<Record<MedanSep, string>>;

/** Validasi klien — cermin aturan server. Kosong = sah. */
export function validasi(f: FormSep, ranap: boolean): GalatSep {
  const g: GalatSep = {};
  if (ranap && f.naikKelas) {
    if (!f.klsRawatNaik) g.klsRawatNaik = "Pilih kelas tujuan naik kelas.";
    if (!f.pembiayaan) g.pembiayaan = "Pilih siapa yang membiayai selisih kelas.";
    else if (f.pembiayaan !== "1" && !f.penanggungJawab.trim()) g.penanggungJawab = "Isi nama penanggung jawab biaya.";
  }
  if (!f.diagAwal) g.diagAwal = "Diagnosa awal wajib diisi.";
  if (!ranap && !f.dpjpLayan) g.dpjpLayan = "Pilih DPJP pelayanan.";
  const telp = rapikanTelp(f.noTelp);
  if (!telp) g.noTelp = "No. telepon wajib diisi.";
  else if (!/^\+?\d{8,15}$/.test(telp)) g.noTelp = "No. telepon 8–15 digit angka, mis. 081234567890.";
  if (f.catatan.trim().length > MAKS_CATATAN) g.catatan = `Catatan maksimal ${MAKS_CATATAN} karakter.`;
  return g;
}

/** Urutan medan untuk memindahkan fokus ke galat pertama. */
export const URUTAN_MEDAN: MedanSep[] = [
  "klsRawatNaik", "pembiayaan", "penanggungJawab", "diagAwal", "dpjpLayan", "noTelp", "catatan",
];
