// Tipe, opsi, validasi & ringkasan dialog "Terbitkan SEP" (tab Ubah Penjamin).
// State isian = `SepDraft` (bentuk yang sama dengan modal pendaftaran) → `buildChangePenjaminInput`
// tak berubah. Aturan wajib mengikuti konektor SEP (sepInsertMock R3–R5) + ketentuan V-Claim:
//   telepon & diagnosa awal wajib (RI: server memakai diagnosa utama bila kosong) · RI wajib No. SPRI ·
//   RJ wajib tanggal & PPK rujukan · Prosedur wajib jenis penunjang · naik kelas wajib kelas +
//   pembiayaan (+ penanggung jawab bila bukan pribadi) · kecelakaan wajib tanggal kejadian ·
//   suplesi wajib No. SEP awal.

import type { IcdOption } from "../../rujukan/rujukanTypes";
import type { SepDraft } from "../../sep/sepTypes";
import { KLS_NAIK_OPTS, PEMBIAYAAN_OPTS } from "../../updateSep/updateSepTypes";
import { fmtTanggalPanjang } from "../../kecelakaan/kecelakaanWaktu";

export { KLS_NAIK_OPTS, PEMBIAYAAN_OPTS };

export type UnitSep = "IGD" | "Rawat Jalan" | "Rawat Inap";
export type LangkahSep = "rujukan" | "sep" | "periksa";

export const LANGKAH_LABEL: Record<LangkahSep, string> = { rujukan: "Rujukan", sep: "Data SEP", periksa: "Periksa & terbitkan" };

export const MAKS_CATATAN = 200;

export const TUJUAN_OPTS = [
  { value: "0", label: "Normal" },
  { value: "1", label: "Prosedur" },
  { value: "2", label: "Konsul dokter" },
] as const;

export const FLAG_PROSEDUR_OPTS = [
  { value: "0", label: "Tidak berkelanjutan" },
  { value: "1", label: "Berkelanjutan" },
] as const;

export const PENUNJANG_OPTS = [
  { value: "1", label: "Radioterapi" },
  { value: "2", label: "Kemoterapi" },
  { value: "3", label: "Rehabilitasi medik" },
  { value: "4", label: "Rehabilitasi psikososial" },
  { value: "5", label: "Transfusi darah" },
  { value: "6", label: "Pelayanan gigi" },
  { value: "7", label: "Laboratorium" },
  { value: "8", label: "USG" },
  { value: "9", label: "Farmasi" },
  { value: "10", label: "Lain-lain" },
  { value: "11", label: "MRI" },
  { value: "12", label: "Hemodialisa" },
] as const;

export const ASESMEN_OPTS = [
  { value: "1", label: "Poli spesialis tidak tersedia hari sebelumnya" },
  { value: "2", label: "Jam poli berakhir hari sebelumnya" },
  { value: "3", label: "Dokter spesialis tidak praktik hari sebelumnya" },
  { value: "4", label: "Atas instruksi RS" },
  { value: "5", label: "Tujuan kontrol" },
] as const;

export const ASAL_RUJUKAN_OPTS = [
  { value: "1", label: "Faskes 1", ket: "puskesmas / klinik" },
  { value: "2", label: "Faskes 2", ket: "rumah sakit" },
] as const;

export const LAKA_OPTS = [
  { value: "0", label: "Bukan kecelakaan" },
  { value: "1", label: "Lalu lintas", ket: "bukan kecelakaan kerja" },
  { value: "2", label: "Lalu lintas", ket: "sekaligus kecelakaan kerja" },
  { value: "3", label: "Kecelakaan kerja" },
] as const;

export const KLS_HAK: Record<string, string> = { "1": "Kelas 1", "2": "Kelas 2", "3": "Kelas 3" };

/** Kunjungan → jenis pelayanan SEP. RI = "1"; RJ & IGD (gawat darurat) = "2". */
export const jnsDariUnit = (u: UnitSep): "1" | "2" => (u === "Rawat Inap" ? "1" : "2");

export type MedanSep =
  | "tglRujukan" | "ppkRujukan" | "diagAwal" | "kdPenunjang" | "klsRawatNaik" | "pembiayaan" | "penanggungJawab"
  | "skdpNoSurat" | "tglKejadian" | "noSepSuplesi" | "noTelp" | "catatan";

export type GalatSep = Partial<Record<MedanSep, string>>;

/** Urutan tampil isian — fokus ke galat pertama sesuai urutan ini. */
export const URUTAN_MEDAN: readonly MedanSep[] = [
  "tglRujukan", "ppkRujukan", "kdPenunjang", "klsRawatNaik", "pembiayaan", "penanggungJawab", "skdpNoSurat",
  "diagAwal", "tglKejadian", "noSepSuplesi", "noTelp", "catatan",
];

export const rapikanTelp = (s: string) => s.replace(/[\s.()-]/g, "");

export function validasiSep(d: SepDraft, unit: UnitSep): GalatSep {
  const g: GalatSep = {};
  const ranap = unit === "Rawat Inap";
  const rj = unit === "Rawat Jalan";
  const jalan = d.jnsPelayanan === "2";

  if (rj) {
    if (!d.tglRujukan) g.tglRujukan = "Isi tanggal rujukan.";
    if (!d.ppkRujukan.trim()) g.ppkRujukan = "Isi kode faskes perujuk.";
  }
  if (jalan && d.tujuanKunj === "1" && !d.kdPenunjang) g.kdPenunjang = "Pilih jenis penunjang untuk tujuan prosedur.";
  if (ranap && d.naikKelas) {
    if (!d.klsRawatNaik) g.klsRawatNaik = "Pilih kelas tujuan.";
    if (!d.pembiayaan) g.pembiayaan = "Pilih siapa yang menanggung selisih biaya.";
    else if (d.pembiayaan !== "1" && !d.penanggungJawab.trim()) g.penanggungJawab = "Isi nama penanggung jawab biaya.";
  }
  if (ranap && !d.skdpNoSurat.trim()) g.skdpNoSurat = "Rawat inap wajib memakai No. SPRI.";
  if (!ranap && !d.diagAwal.trim()) g.diagAwal = "Pilih diagnosa awal (ICD-10).";
  if (d.lakaLantas !== "0" && !d.tglKejadian) g.tglKejadian = "Isi tanggal kejadian.";
  if (d.lakaLantas !== "0" && d.suplesi === "1" && !d.noSepSuplesi.trim()) g.noSepSuplesi = "Isi No. SEP kecelakaan sebelumnya.";
  const telp = rapikanTelp(d.noTelp);
  if (!telp) g.noTelp = "No. telepon wajib — BPJS menolak SEP tanpa kontak peserta.";
  else if (!/^\+?\d{8,15}$/.test(telp)) g.noTelp = "Nomor telepon 8–15 digit, mis. 081234567890.";
  if (d.catatan.length > MAKS_CATATAN) g.catatan = `Catatan maksimal ${MAKS_CATATAN} karakter.`;
  return g;
}

/** Penyebab penolakan BPJS (BpjsMetaError.field) → isian di langkah Data SEP. */
export const MEDAN_TOLAK: Record<string, { medan?: MedanSep; label: string }> = {
  noTelp: { medan: "noTelp", label: "No. telepon" },
  diagAwal: { medan: "diagAwal", label: "Diagnosa awal" },
  skdpNoSurat: { medan: "skdpNoSurat", label: "No. SPRI / surat kontrol" },
  noKartu: { label: "No. kartu BPJS" },
  ppkPelayanan: { label: "Kode PPK pelayanan" },
  tglSep: { label: "Tanggal SEP" },
};

const labelDari = (opts: readonly { value: string; label: string; ket?: string }[], v: string) => {
  const o = opts.find((x) => x.value === v);
  return o ? (o.ket ? `${o.label} (${o.ket})` : o.label) : "";
};

export const labelDx = (o: IcdOption | null) => (!o ? "" : o.name && o.name !== o.code ? `${o.code} · ${o.name}` : o.code);

export interface BarisPeriksa {
  label: string;
  nilai: string;
}

export interface GrupPeriksa {
  judul: string;
  baris: BarisPeriksa[];
}

/** Ringkasan langkah Periksa — hanya baris yang relevan untuk unit & pilihan. */
export function ringkasanSep(
  d: SepDraft,
  unit: UnitSep,
  ctx: { diag: IcdOption | null; namaDpjp: string; noRujukan: string; sumberRujukan: string },
): GrupPeriksa[] {
  const ranap = unit === "Rawat Inap";
  const jalan = d.jnsPelayanan === "2";
  const grup: GrupPeriksa[] = [];

  grup.push({
    judul: "Pelayanan",
    baris: [
      { label: "Tanggal SEP", nilai: fmtTanggalPanjang(d.tglSep) },
      { label: "Jenis pelayanan", nilai: ranap ? "Rawat inap" : unit === "IGD" ? "Rawat jalan (gawat darurat)" : "Rawat jalan" },
      { label: "Hak kelas", nilai: KLS_HAK[d.klsRawatHak] ?? "—" },
      ...(ranap
        ? [{
            label: "Kelas rawat",
            nilai: d.naikKelas
              ? `Naik ke ${labelDari(KLS_NAIK_OPTS, d.klsRawatNaik) || "—"} · ${labelDari(PEMBIAYAAN_OPTS, d.pembiayaan) || "—"}${d.penanggungJawab ? ` · ${d.penanggungJawab}` : ""}`
              : "Sesuai hak kelas",
          }]
        : []),
      { label: "Diagnosa awal", nilai: labelDx(ctx.diag) || (ranap ? "Diagnosa utama kunjungan (otomatis)" : "—") },
    ],
  });

  grup.push({
    judul: "Rujukan",
    baris: unit === "Rawat Jalan"
      ? [
          { label: "Sumber", nilai: ctx.sumberRujukan },
          { label: "No. rujukan", nilai: ctx.noRujukan || "—" },
          { label: "Asal rujukan", nilai: labelDari(ASAL_RUJUKAN_OPTS, d.asalRujukan) || "—" },
          { label: "Tanggal rujukan", nilai: d.tglRujukan ? fmtTanggalPanjang(d.tglRujukan) : "—" },
          { label: "PPK perujuk", nilai: d.ppkRujukan || "—" },
        ]
      : [{ label: "Rujukan", nilai: "Internal RS — nomor & tanggal dibuat sistem" }],
  });

  if (jalan) {
    grup.push({
      judul: "Layanan",
      baris: [
        { label: "Tujuan kunjungan", nilai: labelDari(TUJUAN_OPTS, d.tujuanKunj) },
        ...(d.tujuanKunj === "1"
          ? [
              { label: "Prosedur", nilai: labelDari(FLAG_PROSEDUR_OPTS, d.flagProcedure || "0") },
              { label: "Penunjang", nilai: labelDari(PENUNJANG_OPTS, d.kdPenunjang) || "—" },
            ]
          : d.assesmentPel
            ? [{ label: "Asesmen pelayanan", nilai: labelDari(ASESMEN_OPTS, d.assesmentPel) }]
            : []),
        { label: "DPJP pelayanan", nilai: ctx.namaDpjp || "—" },
        { label: "Poli eksekutif", nilai: d.poliEksekutif === "1" ? "Ya" : "Tidak" },
      ],
    });
  }

  if (d.skdpNoSurat || ranap) {
    grup.push({ judul: ranap ? "SPRI" : "Surat kontrol", baris: [{ label: "No. surat", nilai: d.skdpNoSurat || "—" }] });
  }

  grup.push({
    judul: "Penjaminan",
    baris: [
      { label: "Kecelakaan", nilai: labelDari(LAKA_OPTS, d.lakaLantas) },
      ...(d.lakaLantas !== "0"
        ? [
            { label: "Tanggal kejadian", nilai: d.tglKejadian ? fmtTanggalPanjang(d.tglKejadian) : "—" },
            ...(d.noLP ? [{ label: "No. laporan polisi", nilai: d.noLP }] : []),
            ...(d.suplesi === "1" ? [{ label: "Suplesi", nilai: d.noSepSuplesi || "—" }] : []),
          ]
        : []),
      { label: "COB", nilai: d.cob === "1" ? "Ya" : "Tidak" },
      { label: "Katarak", nilai: d.katarak === "1" ? "Ya" : "Tidak" },
    ],
  });

  grup.push({
    judul: "Kontak",
    baris: [
      { label: "No. telepon", nilai: d.noTelp || "—" },
      ...(d.catatan.trim() ? [{ label: "Catatan", nilai: d.catatan.trim() }] : []),
    ],
  });

  return grup;
}
