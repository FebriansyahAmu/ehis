import "server-only";

/**
 * Gerbang kesiapan klaim (EKL-FR-F1/F2/F3) + tenggat pengajuan + format waktu E-Klaim.
 * Murni (tanpa DB): masukan = fakta episode yang sudah dimuat Service. Waktu memakai jam dinding RS
 * (`rsParts`, env RS_TIMEZONE) — E-Klaim menerima `YYYY-MM-DD HH:mm:ss` tanpa zona (C-T6).
 */

import { BATAS_AJUAN_TANGGAL, KEDALUWARSA_BULAN } from "@/lib/eklaim/periode";
import { rsParts } from "@/lib/time/rsTime";
import type { KesiapanDTO, SyaratDTO, TenggatDTO } from "@/lib/schemas/eklaim/klaim";

const dua = (n: number) => String(n).padStart(2, "0");

/** Instan → `YYYY-MM-DD HH:mm:ss` jam dinding RS (C-T6). */
export function waktuWs(d: Date): string {
  const p = rsParts(d);
  return `${p.year}-${dua(p.month)}-${dua(p.day)} ${dua(p.hour)}:${dua(p.minute)}:${dua(p.second)}`;
}

/** Tanggal lahir (`@db.Date`, UTC-midnight) → `YYYY-MM-DD 00:00:00` tanpa geser zona. */
export function tanggalLahirWs(d: Date): string {
  return `${d.getUTCFullYear()}-${dua(d.getUTCMonth() + 1)}-${dua(d.getUTCDate())} 00:00:00`;
}

export function umurTahun(tanggalLahir: Date | null, acuan = new Date()): number | null {
  if (!tanggalLahir) return null;
  const a = rsParts(acuan);
  let umur = a.year - tanggalLahir.getUTCFullYear();
  if (a.month * 100 + a.day < (tanggalLahir.getUTCMonth() + 1) * 100 + tanggalLahir.getUTCDate()) umur -= 1;
  return umur < 0 ? null : umur;
}

/** Hari kalender RS antara dua instan, minimal 1 (lama rawat). */
/** Umur maksimal yang masih dianggap wajar (di atasnya hampir pasti salah ketik tahun lahir). */
export const UMUR_MAKS_WAJAR = 125;

/**
 * EG-13 — identitas pasien untuk `new_claim`: tanggal lahir wajib ADA dan WAJAR (tidak sesudah tanggal masuk,
 * umur ≤ 125 tahun). Jenis kelamin wajib di skema (enum L/P). Null = lolos; teks = alasan untuk pengguna.
 * Tanggal lahir salah membuat E-Klaim menghitung umur keliru → grouper memilih kelompok umur yang salah.
 */
export function masalahIdentitas(tanggalLahir: Date | null, masuk: Date): string | null {
  if (!tanggalLahir) return "Tanggal lahir pasien kosong";
  const m = rsParts(masuk);
  const lahir = tanggalLahir.getUTCFullYear() * 10_000 + (tanggalLahir.getUTCMonth() + 1) * 100 + tanggalLahir.getUTCDate();
  if (lahir > m.year * 10_000 + m.month * 100 + m.day) return "Tanggal lahir pasien sesudah tanggal masuk — periksa data pasien";
  const umur = umurTahun(tanggalLahir, masuk);
  if (umur !== null && umur > UMUR_MAKS_WAJAR) return `Umur pasien ${umur} tahun saat masuk — periksa tahun lahir`;
  return null;
}

export function lamaRawat(masuk: Date, pulang: Date | null): number {
  if (!pulang) return 0;
  const a = rsParts(masuk);
  const b = rsParts(pulang);
  const hari = Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
  return Math.max(1, hari);
}

/**
 * Bulan layanan = bulan tanggal pulang (atau masuk bila belum pulang); batas ajuan tanggal 10 bulan
 * berikutnya, kedaluwarsa 6 bulan sesudah layanan (EG-27 — angka pasti menunggu PRD Q-E13).
 */
export function tenggatDari(pulang: Date | null, masuk: Date): TenggatDTO {
  const p = rsParts(pulang ?? masuk);
  const batas = new Date(Date.UTC(p.year, p.month, BATAS_AJUAN_TANGGAL));
  const kedaluwarsa = new Date(Date.UTC(p.year, p.month - 1 + KEDALUWARSA_BULAN, p.day));
  const ymd = (d: Date) => `${d.getUTCFullYear()}-${dua(d.getUTCMonth() + 1)}-${dua(d.getUTCDate())}`;
  return { bulanLayanan: `${p.year}-${dua(p.month)}`, batasAjuan: ymd(batas), kedaluwarsa: ymd(kedaluwarsa) };
}

export interface FaktaKesiapan {
  selesai: boolean;
  invoiceFinal: boolean;
  /** Ada kunjungan anggota yang invoice-nya belum Final (untuk keterangan). */
  invoiceDraft: number;
  untariffed: number;
  /** Null = identitas lengkap & wajar; teks = alasan (EG-13). */
  identitas: { masalah: string | null };
  nikKoder: boolean;
  tb: boolean;
  sitbValid: boolean;
  resumeTte: boolean;
  nikDukcapil: boolean;
  encounter: { terkirim: number; total: number };
  /** Ventilasi invasif: masih berjalan (memblokir final) + pra-cek kode 96.71/96.72 (peringatan). */
  ventilator: { berjalan: boolean; status: "tidak_berlaku" | "lolos" | "peringatan"; keterangan: string };
}

export function hitungKesiapan(f: FaktaKesiapan, bulanLayanan: string, bulanWajibRme: string, tautanRawat: string): KesiapanDTO {
  const wajib = bulanLayanan >= bulanWajibRme;
  const seb = (ok: boolean): SyaratDTO["status"] => (ok ? "lolos" : wajib ? "kurang" : "peringatan");
  const st = (ok: boolean): SyaratDTO["status"] => (ok ? "lolos" : "kurang");
  const encOk = f.encounter.total > 0 && f.encounter.terkirim === f.encounter.total;

  const syarat: SyaratDTO[] = [
    { kode: "sep_terbit", status: "lolos", keterangan: "SEP terbit", menghalangi: "buat_klaim", tautan: null },
    {
      kode: "kunjungan_selesai",
      status: st(f.selesai),
      keterangan: f.selesai ? "Kunjungan selesai dan terkunci" : "Pasien belum dipulangkan / kunjungan belum diselesaikan",
      menghalangi: "buat_klaim",
      tautan: f.selesai ? null : tautanRawat,
    },
    {
      kode: "invoice_final",
      status: st(f.invoiceFinal && f.untariffed === 0),
      keterangan: !f.invoiceFinal
        ? `Invoice episode masih Draft (${f.invoiceDraft} kunjungan)`
        : f.untariffed > 0
          ? `${f.untariffed} baris tagihan belum bertarif`
          : "Invoice episode Final",
      menghalangi: "buat_klaim",
      tautan: f.invoiceFinal && f.untariffed === 0 ? null : "/ehis-billing/tagihan",
    },
    {
      kode: "identitas_pasien",
      status: st(f.identitas.masalah === null),
      keterangan: f.identitas.masalah ?? "Tanggal lahir & jenis kelamin lengkap",
      menghalangi: "buat_klaim",
      tautan: f.identitas.masalah === null ? null : "/ehis-registration/pasien",
    },
    {
      kode: "nik_koder",
      status: st(f.nikKoder),
      keterangan: f.nikKoder
        ? "NIK pegawai akun Anda tersedia — keterdaftaran di E-Klaim diperiksa saat kirim (E2006)"
        : "Akun Anda belum tertaut ke pegawai ber-NIK",
      menghalangi: "buat_klaim",
      tautan: null,
    },
    {
      kode: "sitb",
      status: !f.tb ? "tidak_berlaku" : f.sitbValid ? "lolos" : "kurang",
      keterangan: !f.tb
        ? "Bukan diagnosa TB"
        : f.sitbValid
          ? "No. Register SITB tervalidasi"
          : "Diagnosa TB (A15–A19) tanpa No. Register SITB tervalidasi (E2066)",
      menghalangi: "final_klaim",
      tautan: null,
    },
    {
      kode: "resume_tte",
      status: seb(f.resumeTte),
      keterangan: f.resumeTte
        ? "Resume medis sudah ditandatangani (TTE internal — sertifikasi PSrE menyusul, epik E2)"
        : "Resume medis belum ditandatangani",
      menghalangi: "final_klaim",
      tautan: null,
    },
    {
      kode: "nik_dukcapil",
      status: seb(f.nikDukcapil),
      keterangan: f.nikDukcapil ? "NIK pasien terverifikasi (IHS SATUSEHAT)" : "NIK pasien belum terverifikasi SATUSEHAT/Dukcapil",
      menghalangi: "final_klaim",
      tautan: f.nikDukcapil ? null : "/ehis-fhir/pasien",
    },
    {
      kode: "encounter_satusehat",
      status: seb(encOk),
      keterangan: encOk
        ? "Encounter episode terkirim ke SATUSEHAT"
        : `Encounter belum terkirim ke SATUSEHAT (${f.encounter.terkirim}/${f.encounter.total} kunjungan)`,
      menghalangi: "final_klaim",
      tautan: encOk ? null : "/ehis-fhir/kunjungan",
    },
    {
      kode: "ventilator",
      status: f.ventilator.berjalan ? "kurang" : f.ventilator.status,
      keterangan: f.ventilator.berjalan
        ? "Catatan ventilator masih berjalan — catat jam selesai di rekam medis (tab Ventilator)"
        : f.ventilator.keterangan,
      menghalangi: "final_klaim",
      tautan: f.ventilator.berjalan ? tautanRawat : null,
    },
  ];

  return {
    bisaDibuat: syarat.every((s) => s.menghalangi !== "buat_klaim" || s.status === "lolos"),
    bisaFinal: syarat.every((s) => s.status !== "kurang"),
    gerbangSeb: wajib ? "wajib" : "peringatan",
    syarat,
  };
}
