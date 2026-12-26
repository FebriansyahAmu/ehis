// Penyusun isi dokumen berkas klaim dari data rekam medis (C-A26) — MURNI (tanpa DB/IO; diuji dokumenKlaim.test.ts).
// Tiap penyusun menerima data sumber yang sudah dimuat + identitas episode, lalu mengembalikan:
//   status  — tersedia | tidak_ada | belum_siap (mis. hasil lab belum divalidasi)
//   ringkas — ringkasan/alasan dalam bahasa pengguna
//   wajib   — dokumen dianggap wajib untuk klaim ini (dasar meter kelengkapan)
//   isi     — judul + blok PDF (tanpa kaki & waktu cetak → isi yang sama = sidik yang sama)
// Sidik isi dipakai untuk mendeteksi "berubah di RME sesudah ditarik".

import type { BlokPdf } from "@/lib/pdf/pdfSederhana";

export interface FormatDok {
  waktu: (d: Date) => string;
  tanggal: (d: Date) => string;
  rp: (n: number) => string;
}

export interface IdentitasDok {
  nama: string;
  noRm: string;
  jenisKelamin: string;
  umur: string;
  noSep: string;
  rawat: string;
  dpjp: string | null;
}

export interface IsiDok {
  judul: string;
  subjudul: string;
  blok: BlokPdf[];
  tteStatus?: "ber_tte" | "tanpa_tte" | null;
}

export interface HasilSusun {
  status: "tersedia" | "tidak_ada" | "belum_siap";
  ringkas: string;
  wajib: boolean;
  isi: IsiDok | null;
}

const identitas = (id: IdentitasDok): BlokPdf => ({
  t: "kv",
  isi: [
    ["Nama pasien", `${id.nama} (${id.jenisKelamin}, ${id.umur})`],
    ["No. rekam medis", id.noRm],
    ["No. SEP", id.noSep],
    ["Rawat", id.rawat],
    ["DPJP", id.dpjp ?? "-"],
  ],
});

const ada = (s: string | null | undefined): s is string => !!s && s.trim().length > 0;
const pasang = (isi: [string, string | null | undefined][]): (readonly [string, string])[] =>
  isi.filter((r): r is [string, string] => ada(r[1])).map(([l, v]) => [l, v.trim()] as const);

// ── SEP (Surat Elegibilitas Peserta) ────────────────────────────────────────

export interface SepCetakSumber {
  status: string;
  deletedAt: Date | null;
  noSep: string | null;
  noKartu: string;
  /** Kolom DATE (UTC tengah malam) — diformat dengan zona RS (WIB/WITA/WIT, selalu di depan UTC → tanggal tetap). */
  tglSep: Date;
  ppkPelayanan: string;
  jnsPelayanan: string;
  klsRawatHak: string | null;
  noMr: string | null;
  naikKelas: boolean;
  klsRawatNaik: string | null;
  pembiayaan: string | null;
  penanggungJawab: string | null;
  tujuanKunj: string;
  flagProcedure: string | null;
  kdPenunjang: string | null;
  assesmentPel: string | null;
  poliEksekutif: boolean;
  poliTujuan: string | null;
  diagAwal: string | null;
  lakaLantas: string;
  penjamin: string | null;
  noLp: string | null;
  tglKejadian: Date | null;
  keteranganLaka: string | null;
  suplesi: boolean;
  noSepSuplesi: string | null;
  cob: boolean;
  katarak: boolean;
  skdpNoSurat: string | null;
  noTelp: string | null;
  catatan: string | null;
  rujukan: { noRujukan: string; tglRujukan: Date | null; ppkRujukan: string | null; diagnosaKode: string | null; diagnosaNama: string | null; poliTujuan: string | null } | null;
  kunjungan: { poli: string | null; penjaminTipe: string; diagnosaMasuk: string | null; pasien: { noRm: string; tanggalLahir: Date | null } };
}

const JNS_RAWAT_SEP: Record<string, string> = { RawatInap: "Rawat Inap", RawatJalan: "Rawat Jalan" };
const TUJUAN_SEP: Record<string, string> = { Normal: "Normal", Prosedur: "Prosedur", KonsulDokter: "Konsul Dokter" };
const KELAS_ROMAWI: Record<string, string> = { "1": "I", "2": "II", "3": "III" };
const KELAS_NAIK: Record<string, string> = {
  "1": "VVIP", "2": "VIP", "3": "Kelas I", "4": "Kelas II", "5": "Kelas III", "6": "ICCU", "7": "ICU", "8": "Di atas Kelas I",
};
const PESERTA_SEP: Record<string, string> = { BPJS_Non_PBI: "Non-PBI", BPJS_PBI: "PBI (APBN/APBD)" };
const LAKA_SEP: Record<string, string> = {
  BKLL: "Bukan kecelakaan",
  KLL_BKK: "Kecelakaan lalu lintas (bukan kecelakaan kerja)",
  KLL_KK: "Kecelakaan lalu lintas dan kecelakaan kerja",
  KK: "Kecelakaan kerja",
};
const BADAN_PENJAMIN: Record<string, string> = { "1": "Jasa Raharja", "2": "BPJS Ketenagakerjaan", "3": "Taspen", "4": "Asabri" };
const PEMBIAYAAN: Record<string, string> = { "1": "Pribadi", "2": "Pemberi kerja", "3": "Asuransi kesehatan tambahan" };

const kelasHak = (k: string | null) => (k ? `Kelas ${KELAS_ROMAWI[k] ?? k}` : null);

export function susunSep(
  s: SepCetakSumber | null,
  ctx: { id: IdentitasDok; f: FormatDok; rsNama: string; diagAwalNama: string | null },
): HasilSusun {
  if (!s || s.deletedAt) return { status: "tidak_ada", ringkas: "Data SEP kunjungan ini tidak ditemukan di EHIS", wajib: true, isi: null };
  if (s.status !== "Terbit" || !s.noSep) {
    const alasan = s.status === "Batal" ? "SEP kunjungan ini sudah dibatalkan" : "SEP kunjungan ini belum terbit";
    return { status: "belum_siap", ringkas: `${alasan} — periksa di Registrasi atau Hub BPJS`, wajib: true, isi: null };
  }
  const { f } = ctx;
  const r = s.rujukan;
  const perujukLuar = !!r?.ppkRujukan && r.ppkRujukan !== s.ppkPelayanan;
  const kelasRawat = s.naikKelas && s.klsRawatNaik ? (KELAS_NAIK[s.klsRawatNaik] ?? `Kelas ${s.klsRawatNaik}`) : kelasHak(s.klsRawatHak);
  const diagKode = s.diagAwal ?? r?.diagnosaKode ?? null;
  const diagNama = r?.diagnosaKode === diagKode && r?.diagnosaNama ? r.diagnosaNama : (ctx.diagAwalNama ?? s.kunjungan.diagnosaMasuk);
  const prosedur = [s.flagProcedure === "1" && "Prosedur berkelanjutan", s.flagProcedure === "0" && "Prosedur tidak berkelanjutan", s.kdPenunjang && `penunjang ${s.kdPenunjang}`]
    .filter(Boolean)
    .join(", ");
  const kecelakaan = s.lakaLantas !== "BKLL";

  const blok: BlokPdf[] = [
    {
      t: "kv",
      isi: pasang([
        ["No. SEP", s.noSep],
        ["Tgl. SEP", f.tanggal(s.tglSep)],
        ["No. kartu", `${s.noKartu}${s.noMr || s.kunjungan.pasien.noRm ? ` (MR. ${s.noMr ?? s.kunjungan.pasien.noRm})` : ""}`],
        ["Nama peserta", ctx.id.nama],
        ["Tgl. lahir", s.kunjungan.pasien.tanggalLahir ? `${f.tanggal(s.kunjungan.pasien.tanggalLahir)} · ${ctx.id.jenisKelamin}` : ctx.id.jenisKelamin],
        ["No. telepon", s.noTelp],
        ["Sub/spesialis", s.poliTujuan ?? s.kunjungan.poli ?? (s.jnsPelayanan === "RawatInap" ? "Rawat inap" : null)],
        ["Dokter", ctx.id.dpjp],
        ["Faskes perujuk", perujukLuar ? r!.ppkRujukan : ctx.rsNama],
        ["Diagnosa awal", diagKode ? `${diagKode}${diagNama ? ` (${diagNama})` : ""}` : null],
        ["Catatan", s.catatan],
      ]),
    },
    { t: "garis" },
    {
      t: "kv",
      isi: pasang([
        ["Peserta", PESERTA_SEP[s.kunjungan.penjaminTipe] ?? s.kunjungan.penjaminTipe],
        ["Jns. rawat", JNS_RAWAT_SEP[s.jnsPelayanan] ?? s.jnsPelayanan],
        ["Jns. kunjungan", s.jnsPelayanan === "RawatJalan" ? (TUJUAN_SEP[s.tujuanKunj] ?? s.tujuanKunj) : null],
        ["Prosedur", prosedur || null],
        ["Assesment pelayanan", s.assesmentPel],
        ["Poli eksekutif", s.poliEksekutif ? "Ya" : null],
        ["Poli perujuk", r?.poliTujuan],
        ["Kelas hak", kelasHak(s.klsRawatHak)],
        ["Kelas rawat", kelasRawat],
        ["Naik kelas", s.naikKelas ? [PEMBIAYAAN[s.pembiayaan ?? ""] ?? s.pembiayaan, s.penanggungJawab && `penanggung jawab ${s.penanggungJawab}`].filter(Boolean).join(" · ") || "Ya" : null],
        ["COB", s.cob ? "Ya" : null],
        ["Katarak", s.katarak ? "Ya" : null],
        ["No. surat kontrol/SPRI", s.skdpNoSurat],
        ["No. rujukan", r ? `${r.noRujukan}${r.tglRujukan ? ` · ${f.tanggal(r.tglRujukan)}` : ""}` : null],
      ]),
    },
  ];
  if (kecelakaan) {
    blok.push({ t: "judul", teks: "Jaminan kecelakaan" });
    blok.push({
      t: "kv",
      isi: pasang([
        ["Jenis", LAKA_SEP[s.lakaLantas] ?? s.lakaLantas],
        ["Penjamin", (s.penjamin ?? "").split(",").map((x) => BADAN_PENJAMIN[x.trim()]).filter(Boolean).join(", ")],
        ["No. laporan polisi", s.noLp],
        ["Tgl. kejadian", s.tglKejadian ? f.tanggal(s.tglKejadian) : null],
        ["Keterangan", s.keteranganLaka],
        ["Suplesi", s.suplesi ? (s.noSepSuplesi ? `Ya — SEP ${s.noSepSuplesi}` : "Ya") : null],
      ]),
    });
  }
  blok.push({ t: "spasi" });
  blok.push({
    t: "teks",
    kecil: true,
    redup: true,
    teks: "Salinan data SEP yang tersimpan di EHIS, bukan cetakan V-Claim. Cetakan SEP bertanda tangan peserta dapat diunggah sebagai berkas jenis SEP.",
  });

  return {
    status: "tersedia",
    ringkas: [`Terbit ${f.tanggal(s.tglSep)}`, JNS_RAWAT_SEP[s.jnsPelayanan] ?? s.jnsPelayanan, kelasRawat, kecelakaan && "jaminan kecelakaan"].filter(Boolean).join(" · "),
    wajib: true,
    isi: { judul: "Surat Elegibilitas Peserta (SEP)", subjudul: `No. SEP ${s.noSep} · ${f.tanggal(s.tglSep)}`, blok },
  };
}

// ── Resume medis ────────────────────────────────────────────────────────────

export interface ResumeSumber {
  kunjunganId: string;
  createdAt: Date;
  asalMasuk: string;
  tanggalMasukIgd: string;
  diagnosisIgd: string;
  kondisiMasuk: string;
  kondisiPulang: string;
  ringkasanKlinis: string;
  pencatat: string;
  tteSignedBy: string | null;
  tteSignedAt: Date | null;
  dataKlinis: unknown;
}

export interface DiagnosaSumber {
  kodeIcd10: string;
  namaDiagnosis: string;
  tipe: string;
  status: string | null;
}

export interface ProsedurSumber {
  kode: string;
  nama: string;
}

interface DataKlinis {
  ttvMasuk?: Record<string, unknown> | null;
  ttvPulang?: Record<string, unknown> | null;
  hasilLabAbnormal?: { nama: string; nilai?: string; satuan?: string; rujukan?: string; flag?: string; tanggal?: string }[];
  hasilRad?: { jenis: string; tanggal?: string; kesimpulan?: string }[];
  obatSelamaRawat?: { namaObat: string; dosis?: string; rute?: string; mulaiTanggal?: string; akhirTanggal?: string }[];
  tindakan?: { kodeIcd9?: string; namaTindakan: string; tanggal?: string }[];
}

function ttv(t: Record<string, unknown> | null | undefined): string | null {
  if (!t) return null;
  const v = (k: string) => (typeof t[k] === "number" && (t[k] as number) > 0 ? String(t[k]) : typeof t[k] === "string" && t[k] ? String(t[k]) : null);
  const bagian = [
    v("tekananDarah") && `TD ${v("tekananDarah")} mmHg`,
    v("nadi") && `Nadi ${v("nadi")} x/mnt`,
    v("rr") && `RR ${v("rr")} x/mnt`,
    v("suhu") && `Suhu ${v("suhu")} °C`,
    v("spo2") && `SpO2 ${v("spo2")}%`,
    v("gcs") && `GCS ${v("gcs")}`,
    v("kesadaran"),
  ].filter(Boolean);
  return bagian.length ? `${bagian.join(" · ")}${v("tanggal") ? ` (${v("tanggal")})` : ""}` : null;
}

/** Revisi resume terbaru — kunjungan utama didahulukan. */
export function pilihResume(daftar: readonly ResumeSumber[], idUtama: string): ResumeSumber | null {
  const urut = [...daftar].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return urut.find((r) => r.kunjunganId === idUtama) ?? urut[0] ?? null;
}

export function susunResume(
  r: ResumeSumber | null,
  ctx: { id: IdentitasDok; diagnosa: readonly DiagnosaSumber[]; prosedur: readonly ProsedurSumber[]; f: FormatDok },
): HasilSusun {
  if (!r) return { status: "tidak_ada", ringkas: "Resume medis belum dibuat DPJP di rekam medis", wajib: true, isi: null };
  const dk = (r.dataKlinis ?? {}) as DataKlinis;
  const blok: BlokPdf[] = [identitas(ctx.id)];

  const masuk = pasang([
    ["Asal masuk", r.asalMasuk],
    ["Masuk IGD", r.tanggalMasukIgd],
    ["Diagnosis IGD", r.diagnosisIgd],
    ["Kondisi saat masuk", r.kondisiMasuk],
    ["TTV saat masuk", ttv(dk.ttvMasuk)],
  ]);
  if (masuk.length) blok.push({ t: "judul", teks: "Keadaan masuk" }, { t: "kv", isi: masuk });
  if (ada(r.ringkasanKlinis)) blok.push({ t: "judul", teks: "Ringkasan klinis" }, { t: "teks", teks: r.ringkasanKlinis.trim() });

  if (ctx.diagnosa.length) {
    blok.push(
      { t: "judul", teks: "Diagnosis" },
      {
        t: "tabel",
        kolom: [{ judul: "Kode ICD-10", lebar: 16 }, { judul: "Diagnosis", lebar: 56 }, { judul: "Jenis", lebar: 14 }, { judul: "Status", lebar: 14 }],
        baris: ctx.diagnosa.map((d) => [d.kodeIcd10, d.namaDiagnosis, d.tipe, d.status ?? "-"]),
      },
    );
  }
  const tindakan = [
    ...ctx.prosedur.map((p) => [p.kode, p.nama, "-"]),
    ...(dk.tindakan ?? []).map((t) => [t.kodeIcd9 || "-", t.namaTindakan, t.tanggal || "-"]),
  ];
  if (tindakan.length) {
    blok.push(
      { t: "judul", teks: "Prosedur & tindakan" },
      { t: "tabel", kolom: [{ judul: "Kode ICD-9-CM", lebar: 18 }, { judul: "Prosedur / tindakan", lebar: 62 }, { judul: "Tanggal", lebar: 20 }], baris: tindakan },
    );
  }
  if (dk.hasilLabAbnormal?.length) {
    blok.push(
      { t: "judul", teks: "Hasil laboratorium bermakna" },
      {
        t: "tabel",
        kolom: [{ judul: "Pemeriksaan", lebar: 34 }, { judul: "Hasil", lebar: 16, kanan: true }, { judul: "Rujukan", lebar: 22 }, { judul: "Flag", lebar: 12 }, { judul: "Tanggal", lebar: 16 }],
        baris: dk.hasilLabAbnormal.map((l) => [l.nama, `${l.nilai ?? ""} ${l.satuan ?? ""}`.trim(), l.rujukan ?? "", FLAG[l.flag ?? ""] ?? l.flag ?? "", l.tanggal ?? ""]),
      },
    );
  }
  if (dk.hasilRad?.length) {
    blok.push({ t: "judul", teks: "Hasil radiologi" }, { t: "kv", isi: dk.hasilRad.map((h) => [`${h.jenis}${h.tanggal ? ` (${h.tanggal})` : ""}`, h.kesimpulan || "-"] as const) });
  }
  if (dk.obatSelamaRawat?.length) {
    blok.push(
      { t: "judul", teks: "Terapi / obat selama dirawat" },
      {
        t: "tabel",
        kolom: [{ judul: "Obat", lebar: 40 }, { judul: "Dosis", lebar: 22 }, { judul: "Rute", lebar: 12 }, { judul: "Periode", lebar: 26 }],
        baris: dk.obatSelamaRawat.map((o) => [o.namaObat, o.dosis ?? "", o.rute ?? "", [o.mulaiTanggal, o.akhirTanggal].filter(Boolean).join(" – ")]),
      },
    );
  }
  const pulang = pasang([
    ["Kondisi saat pulang", r.kondisiPulang],
    ["TTV saat pulang", ttv(dk.ttvPulang)],
  ]);
  if (pulang.length) blok.push({ t: "judul", teks: "Keadaan pulang" }, { t: "kv", isi: pulang });

  blok.push({ t: "garis" });
  blok.push(
    r.tteSignedAt
      ? { t: "teks", teks: `Ditandatangani elektronik oleh ${r.tteSignedBy ?? r.pencatat} pada ${ctx.f.waktu(r.tteSignedAt)}.`, kecil: true }
      : { t: "teks", teks: `Disusun oleh ${r.pencatat} pada ${ctx.f.waktu(r.createdAt)} — BELUM ditandatangani DPJP.`, kecil: true, redup: true },
  );

  return {
    status: "tersedia",
    ringkas: r.tteSignedAt ? `Ditandatangani ${r.tteSignedBy ?? r.pencatat}` : "Ada, tetapi belum ditandatangani DPJP",
    wajib: true,
    isi: { judul: "Resume Medis", subjudul: `Revisi ${ctx.f.waktu(r.createdAt)}`, blok, tteStatus: r.tteSignedAt ? "ber_tte" : "tanpa_tte" },
  };
}

// ── Laboratorium ────────────────────────────────────────────────────────────

export interface LabSumber {
  createdAt: Date;
  prioritas: string;
  labNama: string;
  items: { namaTes: string }[];
  results: {
    analis: string;
    catatan: string | null;
    validator: string | null;
    catatanValidator: string | null;
    validatedAt: Date | null;
    values: { nama: string; nilai: string | null; satuan: string; rujukanStr: string; flag: string | null; kategori: string }[];
  }[];
}

const FLAG: Record<string, string> = { H: "Tinggi", L: "Rendah", C: "Kritis" };

export function susunLab(orders: readonly LabSumber[], ctx: { id: IdentitasDok; f: FormatDok }): HasilSusun {
  if (orders.length === 0) return { status: "tidak_ada", ringkas: "Tidak ada pemeriksaan laboratorium di episode ini", wajib: false, isi: null };
  const valid = orders.filter((o) => o.results[0]?.validatedAt);
  const belum = orders.length - valid.length;
  if (valid.length === 0)
    return { status: "belum_siap", ringkas: `${orders.length} pemeriksaan belum divalidasi dokter laboratorium`, wajib: true, isi: null };

  const blok: BlokPdf[] = [identitas(ctx.id)];
  for (const o of valid) {
    const h = o.results[0];
    const nilai = h.values.filter((v) => ada(v.nilai));
    blok.push({ t: "judul", teks: `${o.items.map((i) => i.namaTes).join(", ") || o.labNama} — ${ctx.f.waktu(o.createdAt)}${o.prioritas === "CITO" ? " (CITO)" : ""}` });
    blok.push({
      t: "tabel",
      kolom: [{ judul: "Parameter", lebar: 34 }, { judul: "Hasil", lebar: 13, kanan: true }, { judul: "Satuan", lebar: 13 }, { judul: "Nilai rujukan", lebar: 28 }, { judul: "Flag", lebar: 12 }],
      baris: nilai.map((v) => [v.nama, v.nilai ?? "", v.satuan, v.rujukanStr, FLAG[v.flag ?? ""] ?? ""]),
    });
    const kaki = [`Analis: ${h.analis}`, h.validator && h.validatedAt ? `Divalidasi ${h.validator} pada ${ctx.f.waktu(h.validatedAt)}` : null, h.catatanValidator || h.catatan ? `Catatan: ${h.catatanValidator || h.catatan}` : null];
    blok.push({ t: "teks", teks: kaki.filter(Boolean).join(" · "), kecil: true, redup: true });
  }
  return {
    status: "tersedia",
    ringkas: `${valid.length} pemeriksaan tervalidasi${belum ? ` · ${belum} belum divalidasi (tidak ikut)` : ""}`,
    wajib: true,
    isi: { judul: "Hasil Pemeriksaan Laboratorium", subjudul: `${valid.length} pemeriksaan tervalidasi`, blok },
  };
}

// ── Radiologi ───────────────────────────────────────────────────────────────

export interface RadSumber {
  createdAt: Date;
  prioritas: string;
  items: { nama: string; modalitas: string }[];
  results: {
    indikasiKlinis: string | null;
    teknik: string | null;
    temuan: string | null;
    kesan: string | null;
    saran: string | null;
    radiolog: string;
    radiologSip: string | null;
    validatedAt: Date | null;
  }[];
}

export function susunRad(orders: readonly RadSumber[], ctx: { id: IdentitasDok; f: FormatDok }): HasilSusun {
  if (orders.length === 0) return { status: "tidak_ada", ringkas: "Tidak ada pemeriksaan radiologi di episode ini", wajib: false, isi: null };
  const valid = orders.filter((o) => o.results[0]?.validatedAt);
  const belum = orders.length - valid.length;
  if (valid.length === 0) return { status: "belum_siap", ringkas: `${orders.length} pemeriksaan belum diekspertise radiolog`, wajib: true, isi: null };

  const blok: BlokPdf[] = [identitas(ctx.id)];
  for (const o of valid) {
    const h = o.results[0];
    blok.push({ t: "judul", teks: `${o.items.map((i) => i.nama).join(", ") || "Pemeriksaan radiologi"} — ${ctx.f.waktu(o.createdAt)}${o.prioritas === "CITO" ? " (CITO)" : ""}` });
    blok.push({ t: "kv", isi: pasang([["Indikasi klinis", h.indikasiKlinis], ["Teknik", h.teknik], ["Temuan", h.temuan], ["Kesan", h.kesan], ["Saran", h.saran]]) });
    blok.push({ t: "teks", teks: `Radiolog: ${h.radiolog}${h.radiologSip ? ` (SIP ${h.radiologSip})` : ""} · dirilis ${ctx.f.waktu(h.validatedAt!)}`, kecil: true, redup: true });
  }
  return {
    status: "tersedia",
    ringkas: `${valid.length} ekspertise${belum ? ` · ${belum} belum dirilis (tidak ikut)` : ""}`,
    wajib: true,
    isi: { judul: "Hasil Pemeriksaan Radiologi", subjudul: `${valid.length} ekspertise radiolog`, blok },
  };
}

// ── CPPT ────────────────────────────────────────────────────────────────────

export interface CpptSumber {
  waktuCatatan: Date;
  profesi: string;
  penulis: string;
  jenisCatatan: string;
  subjektif: string | null;
  objektif: string | null;
  asesmen: string | null;
  planning: string | null;
  instruksi: string | null;
  tbakPemberi: string | null;
  verified: boolean | null;
  verifiedBy: string | null;
  verifiedAt: Date | null;
}

const LABEL_SOAP: Record<string, [string, string, string, string]> = {
  SBAR: ["S (Situation)", "B (Background)", "A (Assessment)", "R (Recommendation)"],
  SOAP: ["S (Subjektif)", "O (Objektif)", "A (Asesmen)", "P (Plan)"],
  TBAK: ["S (Subjektif)", "O (Objektif)", "A (Asesmen)", "P (Plan)"],
};

export function susunCppt(entri: readonly CpptSumber[], ctx: { id: IdentitasDok; f: FormatDok; rawatInap: boolean }): HasilSusun {
  if (entri.length === 0)
    return { status: "tidak_ada", ringkas: ctx.rawatInap ? "CPPT rawat inap belum diisi" : "Tidak ada catatan CPPT", wajib: ctx.rawatInap, isi: null };
  const blok: BlokPdf[] = [identitas(ctx.id), { t: "spasi", tinggi: 4 }];
  const perProfesi = new Map<string, number>();
  for (const c of entri) {
    perProfesi.set(c.profesi, (perProfesi.get(c.profesi) ?? 0) + 1);
    const lab = LABEL_SOAP[c.jenisCatatan] ?? LABEL_SOAP.SOAP;
    blok.push({ t: "teks", teks: `${ctx.f.waktu(c.waktuCatatan)} · ${c.profesi} · ${c.penulis} (${c.jenisCatatan})`, tebal: true });
    blok.push({
      t: "kv",
      isi: pasang([
        [lab[0], c.subjektif],
        [lab[1], c.objektif],
        [lab[2], c.asesmen],
        [lab[3], c.planning],
        ["Instruksi", c.instruksi],
        ["Pemberi instruksi (TBAK)", c.tbakPemberi],
        ["Verifikasi DPJP", c.verified ? `${c.verifiedBy ?? "-"}${c.verifiedAt ? `, ${ctx.f.waktu(c.verifiedAt)}` : ""}` : c.verified === false ? "Belum diverifikasi" : null],
      ]),
    });
    blok.push({ t: "garis" });
  }
  const rincian = [...perProfesi].map(([p, n]) => `${n} ${p.toLowerCase()}`).join(", ");
  return {
    status: "tersedia",
    ringkas: `${entri.length} catatan (${rincian})`,
    wajib: ctx.rawatInap,
    isi: { judul: "Catatan Perkembangan Pasien Terintegrasi (CPPT)", subjudul: `${entri.length} catatan`, blok },
  };
}

// ── Triase IGD ──────────────────────────────────────────────────────────────

export interface TriaseSumber {
  waktuTriase: Date;
  triageLevel: string;
  perawatTriase: string;
  caraMasuk: string;
  kondisiTiba: string;
  keluhanUtama: string;
  onset: string;
  lokasiKeluhan: string | null;
  skalaBerat: string | null;
  gejalaPenyerta: string[];
  airwayStatus: string;
  breathingQuality: string;
  nadiTeraba: string;
  kualitasNadi: string | null;
  crt: string | null;
  avpu: string;
  pupil: string | null;
  perdarahan: string | null;
  traumaLuka: string | null;
  diagnosisSementara: string | null;
  tindakanTriase: string[];
  protocolNama: string | null;
}

const LEVEL: Record<string, string> = { P1: "P1 — Resusitasi (merah)", P2: "P2 — Gawat darurat (kuning)", P3: "P3 — Mendesak (hijau)", P4: "P4 — Tidak mendesak" };

export function susunTriase(t: TriaseSumber | null, ctx: { id: IdentitasDok; f: FormatDok; lewatIgd: boolean }): HasilSusun {
  if (!ctx.lewatIgd) return { status: "tidak_ada", ringkas: "Episode tidak melalui IGD", wajib: false, isi: null };
  if (!t) return { status: "tidak_ada", ringkas: "Triase IGD belum diisi di rekam medis", wajib: true, isi: null };
  const blok: BlokPdf[] = [
    identitas(ctx.id),
    { t: "judul", teks: "Hasil triase" },
    {
      t: "kv",
      isi: pasang([
        ["Level triase", LEVEL[t.triageLevel] ?? t.triageLevel],
        ["Waktu triase", ctx.f.waktu(t.waktuTriase)],
        ["Perawat triase", t.perawatTriase],
        ["Protokol", t.protocolNama],
        ["Cara masuk", t.caraMasuk],
        ["Kondisi tiba", t.kondisiTiba],
      ]),
    },
    { t: "judul", teks: "Keluhan" },
    {
      t: "kv",
      isi: pasang([
        ["Keluhan utama", t.keluhanUtama],
        ["Onset", t.onset],
        ["Lokasi", t.lokasiKeluhan],
        ["Skala berat", t.skalaBerat],
        ["Gejala penyerta", t.gejalaPenyerta.join(", ")],
      ]),
    },
    { t: "judul", teks: "Penilaian primer" },
    {
      t: "kv",
      isi: pasang([
        ["Airway", t.airwayStatus],
        ["Breathing", t.breathingQuality],
        ["Circulation", [t.nadiTeraba, t.kualitasNadi, t.crt && `CRT ${t.crt}`, t.perdarahan && `perdarahan ${t.perdarahan}`].filter(Boolean).join(", ")],
        ["Disability", [`AVPU ${t.avpu}`, t.pupil && `pupil ${t.pupil}`].filter(Boolean).join(", ")],
        ["Trauma / luka", t.traumaLuka],
        ["Diagnosis sementara", t.diagnosisSementara],
        ["Tindakan triase", t.tindakanTriase.join(", ")],
      ]),
    },
  ];
  return {
    status: "tersedia",
    ringkas: `${LEVEL[t.triageLevel]?.split(" — ")[0] ?? t.triageLevel} · ${ctx.f.waktu(t.waktuTriase)}`,
    wajib: true,
    isi: { judul: "Lembar Triase Instalasi Gawat Darurat", subjudul: `Triase ${ctx.f.waktu(t.waktuTriase)}`, blok },
  };
}

// ── Tagihan & kuitansi ──────────────────────────────────────────────────────

export interface TagihanSumber {
  noKunjungan: string;
  unit: string;
  noInvoice: string | null;
  lifecycle: string;
  items: { tanggalISO: string; nama: string; kategori: string; qty: number; satuan: string; hargaSatuan: number; diskonItem?: number; voided?: boolean }[];
  subtotal: number;
  diskonInvoice: number;
  totalKoreksi: number;
  grandTotal: number;
  dibayar: number;
  sisa: number;
  payments: { noKwitansi: string; metode: string; kategori: string; nominal: number; kasir: string; voided: boolean; createdAt: string }[];
}

const UNIT: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };

export function susunTagihan(daftar: readonly TagihanSumber[], ctx: { id: IdentitasDok; f: FormatDok }): HasilSusun {
  const berisi = daftar.filter((t) => t.items.length > 0);
  if (berisi.length === 0) return { status: "tidak_ada", ringkas: "Belum ada rincian tagihan untuk episode ini", wajib: true, isi: null };
  const blok: BlokPdf[] = [identitas(ctx.id)];
  let total = 0;
  for (const t of berisi) {
    total += t.grandTotal;
    blok.push({ t: "judul", teks: `${UNIT[t.unit] ?? t.unit} — ${t.noKunjungan}${t.noInvoice ? ` · Invoice ${t.noInvoice}` : ""}${t.lifecycle === "Final" ? "" : " (draf)"}` });
    blok.push({
      t: "tabel",
      kolom: [{ judul: "Tanggal", lebar: 15 }, { judul: "Uraian", lebar: 37 }, { judul: "Kategori", lebar: 15 }, { judul: "Jml", lebar: 8, kanan: true }, { judul: "Tarif", lebar: 12, kanan: true }, { judul: "Subtotal", lebar: 13, kanan: true }],
      baris: t.items
        .filter((i) => !i.voided)
        .map((i) => [ctx.f.tanggal(new Date(i.tanggalISO)), i.nama, i.kategori, `${i.qty} ${i.satuan}`.trim(), ctx.f.rp(i.hargaSatuan), ctx.f.rp(Math.max(0, i.hargaSatuan * i.qty - (i.diskonItem ?? 0)))]),
    });
    blok.push({
      t: "kv",
      isi: [
        ["Subtotal", ctx.f.rp(t.subtotal)],
        ...(t.diskonInvoice ? [["Diskon", ctx.f.rp(t.diskonInvoice)] as const] : []),
        ...(t.totalKoreksi ? [["Nota koreksi", `-${ctx.f.rp(t.totalKoreksi)}`] as const] : []),
        ["Total tagihan", ctx.f.rp(t.grandTotal)],
      ],
    });
    const bayar = t.payments.filter((p) => !p.voided);
    if (bayar.length) {
      blok.push({ t: "teks", teks: "Kuitansi pembayaran", tebal: true });
      blok.push({
        t: "tabel",
        kolom: [{ judul: "No. kuitansi", lebar: 24 }, { judul: "Waktu", lebar: 22 }, { judul: "Jenis", lebar: 16 }, { judul: "Metode", lebar: 14 }, { judul: "Nominal", lebar: 24, kanan: true }],
        baris: bayar.map((p) => [p.noKwitansi, ctx.f.waktu(new Date(p.createdAt)), p.kategori, p.metode, ctx.f.rp(p.nominal)]),
      });
    }
  }
  const bayarTotal = berisi.reduce((s, t) => s + t.dibayar, 0);
  return {
    status: "tersedia",
    ringkas: `${ctx.f.rp(total)}${berisi.length > 1 ? ` · ${berisi.length} kunjungan` : ""}${bayarTotal > 0 ? ` · dibayar ${ctx.f.rp(bayarTotal)}` : ""}`,
    wajib: true,
    isi: { judul: "Rincian Tagihan & Kuitansi", subjudul: `${berisi.length} kunjungan · total ${ctx.f.rp(total)}`, blok },
  };
}
