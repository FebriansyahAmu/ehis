// Subjek triase — siapa yang ditriase. Tiga kemungkinan:
//   kunjungan → pasien sudah terdaftar di IGD (simpan ke kunjungan: POST /kunjungan/:id/triase)
//   pasien    → pasien RS ber-No. RM yang belum terdaftar IGD (POST /triase, pra-pendaftaran)
//   baru      → belum punya No. RM, cukup nama lengkap (POST /triase, pra-pendaftaran)
// Triase pra-pendaftaran ditautkan loket di Daftar Kunjungan → Detail IGD.

import type { PasienTriaseDTO } from "@/lib/api/triase";
import { PENJAMIN_LABEL, type IgdItem } from "../igdLanding";

export type SubjekTriase =
  | { jenis: "kunjungan"; item: IgdItem }
  | { jenis: "pasien"; pasien: PasienTriaseDTO }
  | { jenis: "baru"; nama: string };

export const UNIT_LABEL: Record<string, string> = {
  IGD: "IGD",
  RawatJalan: "Rawat Jalan",
  RawatInap: "Rawat Inap",
};

/** Nama tampil subjek. */
export function namaSubjek(s: SubjekTriase): string {
  if (s.jenis === "kunjungan") return s.item.nama;
  if (s.jenis === "pasien") return s.pasien.nama;
  return s.nama;
}

/** Kunci unik subjek (key komponen & nilai radio). */
export function kunciSubjek(s: SubjekTriase): string {
  if (s.jenis === "kunjungan") return `k:${s.item.id}`;
  if (s.jenis === "pasien") return `p:${s.pasien.id}`;
  return "baru";
}

/** Baris keterangan di kepala dialog. */
export function ketSubjek(s: SubjekTriase): string {
  const umur = (u: number | null) => (u === null ? "umur —" : `${u} th`);
  if (s.jenis === "kunjungan") {
    const it = s.item;
    return `${it.noRM} · ${it.gender} · ${umur(it.umur)} · ${PENJAMIN_LABEL[it.penjamin] ?? it.penjamin}`;
  }
  if (s.jenis === "pasien") return `${s.pasien.noRM} · ${s.pasien.gender} · ${umur(s.pasien.umur)} · belum terdaftar di IGD`;
  return "Pasien baru · belum punya No. RM";
}

/** Saran nama dari kata pencarian (bukan No. RM/NIK). */
export function saranNama(q: string): string {
  const t = q.trim().replace(/\s+/g, " ");
  return t && !/^[\d\s./-]+$/.test(t) ? t : "";
}

export const NAMA_MIN = 3;
