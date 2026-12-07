// Pembangun data contoh klaim E-Klaim — dipakai klaimSeed.ts & storeContoh.ts.
//
// DATA CONTOH, bukan data RS. Semua tanggal dihitung RELATIF terhadap waktu modul dimuat, sehingga
// tampilan tidak "basi" seiring waktu (data contoh lama bertanggal tetap → Beranda lama crash saat
// jendela 14 hari kosong). Dibuang saat BFF /api/v1/eklaim/* tersedia (slice konektor & kandidat).
//
// Bentuk keluaran = DTO di src/lib/schemas/eklaim/klaim.ts (kontrak C-A01–C-A04).

import type {
  AuditKlaimDTO,
  EpisodeKunjunganDTO,
  GroupingRunDTO,
  HasilGroupingRingkasDTO,
  IsianKlaimDTO,
  JenisRawat,
  KelasHak,
  KelompokIsianDTO,
  KesiapanDTO,
  KlaimTahap,
  KodingItemDTO,
  PasienRingkasDTO,
  SyaratDTO,
  TarifRsDTO,
  TarifRsKunci,
  TenggatDTO,
} from "@/lib/schemas/eklaim/klaim";
import { KLAIM_TAHAP, TARIF_RS_KUNCI } from "@/lib/schemas/eklaim/klaim";

export const SEKARANG = Date.now();
const HARI = 86_400_000;

/** Bulan layanan pertama yang wajib berkas RME (SEB 30 Jul 2026). */
export const BULAN_WAJIB_RME = "2027-06";

/** Instan `n` hari lalu pada jam dinding lokal `jam:menit`. */
export function hariLalu(n: number, jam = 9, menit = 0): string {
  const d = new Date(SEKARANG - n * HARI);
  d.setHours(jam, menit, 0, 0);
  return d.toISOString();
}

/** Tambah menit ke instan ISO. */
export function plusMenit(iso: string, menit: number): string {
  return new Date(new Date(iso).getTime() + menit * 60_000).toISOString();
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Bulan layanan = bulan tanggal pulang (atau masuk bila belum pulang), batas tanggal 10 bulan berikutnya. */
export function tenggatDari(pulangAt: string | null, masukAt: string): TenggatDTO {
  const d = new Date(pulangAt ?? masukAt);
  const bulanLayanan = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const batas = new Date(d.getFullYear(), d.getMonth() + 1, 10);
  const kedaluwarsa = new Date(d.getFullYear(), d.getMonth() + 6, d.getDate());
  return { bulanLayanan, batasAjuan: ymd(batas), kedaluwarsa: ymd(kedaluwarsa) };
}

export function umurDari(tanggalLahir: string | null): number | null {
  if (!tanggalLahir) return null;
  const [y, m, d] = tanggalLahir.split("-").map(Number);
  const now = new Date(SEKARANG);
  let umur = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) umur -= 1;
  return umur;
}

export function pasien(
  id: string,
  nama: string,
  noRm: string,
  gender: "L" | "P",
  tanggalLahir: string | null,
  kartu: string,
): PasienRingkasDTO {
  return {
    id,
    nama,
    noRm,
    gender,
    tanggalLahir,
    umurTahun: umurDari(tanggalLahir),
    noKartuMasked: `${kartu.slice(0, 4)}•••••${kartu.slice(-4)}`,
  };
}

// ── Kesiapan ────────────────────────────────────────────────

export interface KondisiKesiapan {
  selesai?: boolean;
  invoiceFinal?: boolean;
  identitas?: boolean;
  nikKoder?: boolean;
  tb?: boolean;
  sitbValid?: boolean;
  resumeTte?: boolean;
  nikDukcapil?: boolean;
  encounter?: boolean;
}

export function kesiapan(k: KondisiKesiapan, bulanLayanan: string): KesiapanDTO {
  const wajib = bulanLayanan >= BULAN_WAJIB_RME;
  const seb = (ok: boolean | undefined): SyaratDTO["status"] => (ok ? "lolos" : wajib ? "kurang" : "peringatan");
  const st = (ok: boolean | undefined): SyaratDTO["status"] => (ok === false ? "kurang" : "lolos");

  const syarat: SyaratDTO[] = [
    { kode: "sep_terbit", status: "lolos", keterangan: "SEP terbit", menghalangi: "buat_klaim", tautan: null },
    {
      kode: "kunjungan_selesai",
      status: st(k.selesai),
      keterangan: k.selesai === false ? "Pasien belum dipulangkan" : "Kunjungan selesai dan terkunci",
      menghalangi: "buat_klaim",
      tautan: k.selesai === false ? "/ehis-care/rawat-inap" : null,
    },
    {
      kode: "invoice_final",
      status: st(k.invoiceFinal),
      keterangan: k.invoiceFinal === false ? "Invoice episode masih Draft" : "Invoice episode Final",
      menghalangi: "buat_klaim",
      tautan: k.invoiceFinal === false ? "/ehis-billing/tagihan" : null,
    },
    {
      kode: "identitas_pasien",
      status: st(k.identitas),
      keterangan: k.identitas === false ? "Tanggal lahir pasien kosong" : "Tanggal lahir & jenis kelamin ada",
      menghalangi: "buat_klaim",
      tautan: k.identitas === false ? "/ehis-registration/pasien" : null,
    },
    {
      kode: "nik_koder",
      status: st(k.nikKoder),
      keterangan:
        k.nikKoder === false ? "NIK koder belum terdaftar di aplikasi E-Klaim (E2006)" : "NIK koder terdaftar di E-Klaim",
      menghalangi: "buat_klaim",
      tautan: null,
    },
    {
      kode: "sitb",
      status: !k.tb ? "tidak_berlaku" : k.sitbValid ? "lolos" : "kurang",
      keterangan: !k.tb
        ? "Bukan diagnosa TB"
        : k.sitbValid
          ? "No. Register SITB tervalidasi"
          : "Diagnosa TB (A15–A19) tanpa No. Register SITB tervalidasi (E2066)",
      menghalangi: "final_klaim",
      tautan: null,
    },
    {
      kode: "resume_tte",
      status: seb(k.resumeTte),
      keterangan: k.resumeTte ? "Resume medis ber-TTE tersertifikasi" : "Resume medis belum ber-TTE tersertifikasi",
      menghalangi: "final_klaim",
      tautan: null,
    },
    {
      kode: "nik_dukcapil",
      status: seb(k.nikDukcapil),
      keterangan: k.nikDukcapil ? "NIK pasien tervalidasi Dukcapil" : "NIK pasien belum divalidasi Dukcapil",
      menghalangi: "final_klaim",
      tautan: k.nikDukcapil ? null : "/ehis-fhir/pasien",
    },
    {
      kode: "encounter_satusehat",
      status: seb(k.encounter),
      keterangan: k.encounter ? "Encounter episode terkirim ke SATUSEHAT" : "Encounter episode belum terkirim ke SATUSEHAT",
      menghalangi: "final_klaim",
      tautan: k.encounter ? null : "/ehis-fhir/kunjungan",
    },
  ];

  return {
    bisaDibuat: syarat.every((s) => s.menghalangi !== "buat_klaim" || s.status === "lolos"),
    bisaFinal: syarat.every((s) => s.status !== "kurang"),
    gerbangSeb: wajib ? "wajib" : "peringatan",
    syarat,
  };
}

// ── Isian set_claim_data (C-D02) ────────────────────────────

export interface SeedIsian {
  jenisRawat: JenisRawat;
  kelasHak: KelasHak;
  masukAt: string;
  pulangAt: string | null;
  dpjp: string | null;
  noSep: string;
  noKartuMasked: string;
  /** null = teks bebas belum terpetakan → dikirim "other" (EG-11). */
  caraMasuk: { kode: string; label: string; sumber: string } | null;
  discharge: { kode: string; label: string; sumber: string } | null;
  tensi: [number, number] | null;
  naikKelas?: { kelas: string; hari: number; pembayar: string };
  icuHari?: number;
  ventilator?: boolean;
  persalinan?: boolean;
  transfusi?: boolean;
  hemodialisis?: boolean;
  koder: string;
}

function isian(
  kunci: string,
  label: string,
  tampil: string,
  asal: IsianKlaimDTO["asal"],
  sumber: string,
  extra: Partial<Pick<IsianKlaimDTO, "kode" | "gap" | "catatan">> = {},
): IsianKlaimDTO {
  return { kunci, label, tampil, asal, sumber, kode: extra.kode ?? null, gap: extra.gap ?? null, catatan: extra.catatan ?? null };
}

const FMT_WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function lamaRawat(masukAt: string, pulangAt: string | null): number {
  if (!pulangAt) return 0;
  const a = new Date(masukAt);
  const b = new Date(pulangAt);
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.max(1, Math.round((db - da) / HARI));
}

export function dataKlaim(s: SeedIsian): KelompokIsianDTO[] {
  const ri = s.jenisRawat === "RI";
  const los = lamaRawat(s.masukAt, s.pulangAt);

  const administrasi: IsianKlaimDTO[] = [
    isian("nomor_sep", "No. SEP", s.noSep, "ehis", "SEP terbit"),
    isian("nomor_kartu", "No. Kartu JKN", s.noKartuMasked, "ehis", "Penjamin BPJS pasien"),
    isian("tgl_masuk", "Tanggal masuk", FMT_WAKTU.format(new Date(s.masukAt)), "ehis", "Kunjungan pertama episode (jam RS)"),
    isian(
      "tgl_pulang",
      "Tanggal pulang",
      s.pulangAt ? FMT_WAKTU.format(new Date(s.pulangAt)) : "—",
      s.pulangAt ? "ehis" : "kosong",
      "Disposisi terakhir",
    ),
    isian("jenis_rawat", "Jenis rawat", ri ? "Rawat inap" : "Rawat jalan", "turunan", "Unit kunjungan utama", { kode: ri ? "1" : "2" }),
    s.caraMasuk
      ? isian("cara_masuk", "Cara masuk", s.caraMasuk.label, "turunan", s.caraMasuk.sumber, { kode: s.caraMasuk.kode })
      : isian("cara_masuk", "Cara masuk", "Lainnya", "kosong", "Asal masuk tercatat sebagai teks bebas", {
          kode: "other",
          gap: "EG-11",
          catatan: "Dikirim sebagai \"other\" sampai cara masuk dicatat sebagai pilihan baku saat pendaftaran.",
        }),
    s.discharge
      ? isian("discharge_status", "Cara pulang", s.discharge.label, "turunan", s.discharge.sumber, { kode: s.discharge.kode })
      : isian("discharge_status", "Cara pulang", "—", "kosong", "Disposisi belum dicatat"),
    isian("nama_dokter", "DPJP", s.dpjp ?? "—", s.dpjp ? "ehis" : "kosong", "DPJP kunjungan"),
    isian("kode_tarif", "Kode tarif RS", "CS", "konfigurasi", "Konfigurasi E-Klaim", {
      gap: "EG-19",
      catatan: "Kode tarif belum ada di Profil RS; sementara diambil dari konfigurasi modul E-Klaim.",
    }),
    isian("payor_id", "Penjamin", "JKN", "konstanta", "Klaim JKN reguler", { kode: "3" }),
    isian("coder_nik", "NIK koder", `Akun ${s.koder}`, "ehis", "NIK pegawai akun login (diambil server, tidak tampil)"),
  ];

  const kelas: IsianKlaimDTO[] = [
    isian(
      "kelas_rawat",
      "Kelas rawat (hak)",
      ri ? `Kelas ${s.kelasHak}` : s.kelasHak === "1" ? "Poli eksekutif" : "Reguler",
      "ehis",
      ri ? "Hak kelas peserta di SEP" : "Jenis poli di SEP",
      { kode: ri ? s.kelasHak : s.kelasHak === "1" ? "1" : "3" },
    ),
    s.naikKelas
      ? isian(
          "upgrade_class_ind",
          "Naik kelas",
          `${s.naikKelas.kelas} · ${s.naikKelas.hari} hari · dibayar ${s.naikKelas.pembayar}`,
          "turunan",
          "SEP naik kelas + hari per kelas dari alokasi bed",
          { kode: "1", gap: "EG-09" },
        )
      : isian("upgrade_class_ind", "Naik kelas", "Tidak", ri ? "ehis" : "tidak_berlaku", ri ? "SEP" : "Rawat jalan", { kode: "0" }),
    ri
      ? isian(
          "icu_los",
          "Hari rawat ICU",
          s.icuHari ? `${s.icuHari} hari dari ${los} hari rawat` : "Tidak ada",
          "turunan",
          "Riwayat ruangan · sensus 24.00",
          { kode: String(s.icuHari ?? 0) },
        )
      : isian("icu_los", "Hari rawat ICU", "—", "tidak_berlaku", "Rawat jalan"),
    s.ventilator
      ? isian("ventilator_hour", "Jam ventilator", "48 jam (contoh)", "turunan", "Tab Ventilator rekam medis · ventilasi invasif", { kode: "48" })
      : isian("ventilator_hour", "Jam ventilator", ri ? "Tidak ada" : "—", ri ? "ehis" : "tidak_berlaku", ri ? "Tab Ventilator rekam medis — tidak ada ventilasi invasif" : "Rawat jalan"),
  ];

  const klinis: IsianKlaimDTO[] = [
    s.tensi
      ? isian("sistole", "Tekanan darah", `${s.tensi[0]}/${s.tensi[1]} mmHg`, "turunan", "TTV terakhir sebelum pulang", {
          catatan: "Aturan pilih (saat masuk atau terakhir) menunggu keputusan casemix — PRD Q-E9.",
        })
      : isian("sistole", "Tekanan darah", "—", "kosong", "TTV belum dicatat"),
  ];
  if (s.persalinan) {
    klinis.push(
      isian("persalinan", "Data persalinan", "—", "belum_didukung", "Catatan persalinan terstruktur belum ada", { gap: "EG-15" }),
      isian("apgar", "Skor APGAR", "—", "belum_didukung", "Form APGAR belum ada", { gap: "EG-15" }),
    );
  }
  if (s.transfusi) {
    klinis.push(isian("kantong_darah", "Kantong darah", "—", "belum_didukung", "Modul transfusi belum ada", { gap: "EG-17" }));
  }
  if (s.hemodialisis) {
    klinis.push(isian("dializer_single_use", "Dializer sekali pakai", "—", "belum_didukung", "Modul hemodialisis belum ada", { gap: "EG-17" }));
  }

  return [
    { judul: "Administrasi", isian: administrasi },
    { judul: "Kelas & perawatan", isian: kelas },
    { judul: "Data klinis", isian: klinis },
  ];
}

// ── Tarif RS (C-D03) ────────────────────────────────────────

const SUMBER_TARIF: Record<TarifRsKunci, string[]> = {
  prosedur_non_bedah: ["Tindakan: prosedur non bedah, tindakan medis, resusitasi"],
  prosedur_bedah: ["Tindakan: bedah minor/mayor/khusus", "Anestesi"],
  konsultasi: ["Tindakan: konsultasi", "Administrasi"],
  tenaga_ahli: ["Jasa dokter (visite, jasa spesialis)"],
  keperawatan: ["Tindakan keperawatan"],
  penunjang: ["Penunjang bedside (EKG, spirometri)"],
  radiologi: ["Order radiologi"],
  laboratorium: ["Order laboratorium"],
  pelayanan_darah: ["Transfusi / bank darah"],
  rehabilitasi: ["Rehabilitasi medik"],
  kamar: ["Akomodasi kelas non-intensif"],
  rawat_intensif: ["Akomodasi ICU/HCU"],
  obat: ["Resep non kronis"],
  obat_kronis: ["Resep obat kronis"],
  obat_kemoterapi: ["Obat kemoterapi"],
  alkes: ["BMHP implan / alat"],
  bmhp: ["BMHP lainnya"],
  sewa_alat: ["Sewa alat"],
};

export function tarifRs(
  nilai: Partial<Record<TarifRsKunci, number>>,
  opsi: { invoiceFinal?: boolean; tidakTerpetakan?: TarifRsDTO["tidakTerpetakan"] } = {},
): TarifRsDTO {
  const baris = TARIF_RS_KUNCI.map((kunci) => ({ kunci, nilai: nilai[kunci] ?? 0, sumber: SUMBER_TARIF[kunci] }));
  const tidakTerpetakan = opsi.tidakTerpetakan ?? [];
  const totalBruto = baris.reduce((a, b) => a + b.nilai, 0) + tidakTerpetakan.reduce((a, b) => a + b.nilai, 0);
  return { baris, totalBruto, tidakTerpetakan, invoiceFinal: opsi.invoiceFinal ?? true };
}

// ── Koding & grouping ───────────────────────────────────────

export type KodeSeed = [kode: string, deskripsi: string, jumlah?: number, imTidakBerlaku?: boolean];

export function koding(
  klaimId: string,
  sistem: "idrg" | "inacbg",
  dx: KodeSeed[],
  px: KodeSeed[],
  oleh: string,
  at: string,
): KodingItemDTO[] {
  const item = (jenis: "dx" | "px", [kode, deskripsi, jumlah, im]: KodeSeed, i: number): KodingItemDTO => ({
    id: `${klaimId}-${sistem}-${jenis}-${i + 1}`,
    sistem,
    jenis,
    urutan: i + 1,
    kode,
    deskripsi,
    jumlah: jumlah ?? 1,
    grupSetting: null,
    imTidakBerlaku: Boolean(im),
    // iDRG: kode RME asal (WHO 4 karakter). INA-CBG: kode iDRG asal = hasil import (C-M13).
    sumberKlinis: sistem === "idrg" ? kode.replace(/^(\w\d\d\.\d)\d$/, "$1") : kode,
    oleh,
    at,
  });
  return [...dx.map((d, i) => item("dx", d, i)), ...px.map((p, i) => item("px", p, i))];
}

export interface SeedGrouping {
  kode: string;
  deskripsi: string;
  mdc?: string;
  costWeight?: number;
  tarif: number;
  opsi?: GroupingRunDTO["opsi"];
  /** Kode opsi yang dipilih di stage 2 (stage 2 dibuat bila diisi). */
  pilihan?: string[];
  tarifStage2?: number;
}

export function grouping(
  klaimId: string,
  sistem: "idrg" | "inacbg",
  g: SeedGrouping,
  oleh: string,
  at: string,
): GroupingRunDTO[] {
  const valid = sistem === "idrg" ? !g.kode.startsWith("36") : !g.kode.startsWith("X");
  const run1: GroupingRunDTO = {
    id: `${klaimId}-${sistem}-1`,
    sistem,
    stage: 1,
    kode: g.kode,
    deskripsi: g.deskripsi,
    mdc: g.mdc ?? null,
    costWeight: g.costWeight ?? null,
    tarif: g.tarif,
    valid,
    opsi: g.opsi ?? [],
    pilihan: [],
    logicVersion: sistem === "idrg" ? "iDRG 1.3" : "INA-CBG 5.10",
    oleh,
    at,
  };
  if (!g.pilihan) return [run1];
  return [
    run1,
    { ...run1, id: `${klaimId}-${sistem}-2`, stage: 2, pilihan: g.pilihan, tarif: g.tarifStage2 ?? g.tarif, at: plusMenit(at, 3) },
  ];
}

export const indeksTahap = (t: KlaimTahap) => KLAIM_TAHAP.indexOf(t);

/** Ringkasan hasil terakhir per sistem; final mengikuti tahap. */
export function ringkasHasil(runs: GroupingRunDTO[], sistem: "idrg" | "inacbg", tahap: KlaimTahap): HasilGroupingRingkasDTO | null {
  const terakhir = runs.filter((r) => r.sistem === sistem).at(-1);
  if (!terakhir) return null;
  const final = indeksTahap(tahap) >= indeksTahap(sistem === "idrg" ? "IdrgFinal" : "InacbgFinal");
  return { sistem, kode: terakhir.kode, deskripsi: terakhir.deskripsi, tarif: terakhir.tarif, final, valid: terakhir.valid };
}

// ── Jejak panggilan (C-S07) ─────────────────────────────────

/** Urutan panggilan E-Klaim sampai tahap `tahap` (dipakai jejak audit contoh). */
export function jejakAudit(
  klaimId: string,
  tahap: KlaimTahap,
  mulai: string,
  oleh: string,
  opsi: { stage2Idrg?: boolean; stage2Inacbg?: boolean; galat?: { method: string; errorNo: string } } = {},
): AuditKlaimDTO[] {
  const i = indeksTahap(tahap);
  const langkah: string[] = ["new_claim", "set_claim_data"];
  if (i >= indeksTahap("IdrgGrouped")) {
    langkah.push("idrg_diagnosa_set", "idrg_procedure_set", "grouper · idrg · stage 1");
    if (opsi.stage2Idrg) langkah.push("grouper · idrg · stage 2");
  }
  if (i >= indeksTahap("IdrgFinal")) langkah.push("idrg_grouper_final");
  if (i >= indeksTahap("InacbgKoding")) langkah.push("idrg_to_inacbg_import");
  if (i >= indeksTahap("InacbgGrouped")) {
    langkah.push("grouper · inacbg · stage 1");
    if (opsi.stage2Inacbg) langkah.push("grouper · inacbg · stage 2");
  }
  if (i >= indeksTahap("InacbgFinal")) langkah.push("inacbg_grouper_final");
  if (i >= indeksTahap("Final")) langkah.push("claim_final");
  if (i >= indeksTahap("Terkirim")) langkah.push("send_claim_individual", "get_claim_status");

  const hasil: AuditKlaimDTO[] = langkah.map((method, n) => ({
    id: `${klaimId}-a${n + 1}`,
    at: plusMenit(mulai, n * 7 + 2),
    method,
    hasil: "ok",
    errorNo: null,
    durasiMs: method.startsWith("grouper") ? 1800 + n * 90 : 240 + n * 35,
    oleh: method === "get_claim_status" ? "Sistem" : oleh,
    mode: "mock",
  }));
  if (opsi.galat) {
    hasil.push({
      id: `${klaimId}-g`,
      at: plusMenit(mulai, langkah.length * 7 + 5),
      method: opsi.galat.method,
      hasil: "galat",
      errorNo: opsi.galat.errorNo,
      durasiMs: 310,
      oleh,
      mode: "mock",
    });
  }
  return hasil.reverse();
}

/** Anggota episode sebelum status Encounter SATUSEHAT-nya diketahui (diisi `denganEncounter`). */
export type EpisodeSeed = Omit<EpisodeKunjunganDTO, "encounter">;

export function episodeTunggal(kunjunganId: string, unit: EpisodeKunjunganDTO["unit"], masukAt: string, keluarAt: string | null, ruangan: string): EpisodeSeed[] {
  return [{ kunjunganId, unit, peran: "utama", masukAt, keluarAt, ruangan }];
}

/** Episode IGD → rawat inap (C-D08): IGD = pra-admisi, RI = utama. */
export function episodeIgdRi(idIgd: string, idRi: string, igdMasuk: string, riMasuk: string, pulang: string | null, ruanganRi: string): EpisodeSeed[] {
  return [
    { kunjunganId: idIgd, unit: "IGD", peran: "pra_admisi", masukAt: igdMasuk, keluarAt: riMasuk, ruangan: "IGD" },
    { kunjunganId: idRi, unit: "RawatInap", peran: "utama", masukAt: riMasuk, keluarAt: pulang, ruangan: ruanganRi },
  ];
}

/** UUID tiruan yang stabil per kunjungan (bentuk Encounter.id SATUSEHAT) — data contoh, bukan ID asli. */
export function encounterIdContoh(kunjunganId: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  for (const c of kunjunganId) {
    h1 = Math.imul(h1 ^ c.charCodeAt(0), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c.charCodeAt(0), 0x5bd1e995) >>> 0;
  }
  const hex = (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).repeat(2);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Lengkapi episode dengan status Encounter SATUSEHAT (terkirim = sesudah pasien keluar). */
export function denganEncounter(episode: EpisodeSeed[], terkirim: boolean | undefined): EpisodeKunjunganDTO[] {
  return episode.map((e) => ({
    ...e,
    encounter: terkirim
      ? { id: encounterIdContoh(e.kunjunganId), status: "terkirim", terkirimAt: plusMenit(e.keluarAt ?? e.masukAt, 35) }
      : { id: null, status: "belum", terkirimAt: null },
  }));
}
