import "server-only";

// Pengaman reopen kunjungan yang sudah diklaim (EG-25). Ringan & tanpa konektor: hanya membaca tabel
// `eklaim` sehingga aman dipanggil di dalam transaksi transisi kunjungan.
//   • Klaim Final/Terkirim → "Batal Selesai" DITOLAK kecuali pengguna mengonfirmasi (`konfirmasiKlaim`).
//     Perubahan rekam medis sesudahnya membuat isian klaim basi (deteksi hash yang sudah ada) → koder
//     wajib menyesuaikan / mengirim ulang data.
//   • Klaim tahap lebih awal → tidak diblokir (hanya informasi di dialog).

import type { Tx } from "@/lib/db/prisma";
import { listTerkaitKunjungan } from "@/lib/dal/eklaim/klaimDal";
import { AppError } from "@/lib/errors/appError";
import { KLAIM_TAHAP, STATUS_BPJS, type KlaimTahap, type StatusBpjs } from "@/lib/schemas/eklaim/klaim";
import { TAHAP_KONFIRMASI_REOPEN, type KlaimTerkaitDTO } from "@/lib/schemas/eklaim/klaimTerkait";

const tahap = (v: string): KlaimTahap => ((KLAIM_TAHAP as readonly string[]).includes(v) ? (v as KlaimTahap) : "Draft");
const statusBpjs = (v: string | null): StatusBpjs | null => (v && (STATUS_BPJS as readonly string[]).includes(v) ? (v as StatusBpjs) : null);

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function terawal(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a < b ? a : b;
}

/** Klaim hidup paling lanjut yang memuat kunjungan; null bila belum pernah diklaim. */
export async function klaimTerkait(kunjunganId: string, tx?: Tx): Promise<KlaimTerkaitDTO | null> {
  const rows = await listTerkaitKunjungan(kunjunganId, tx);
  if (rows.length === 0) return null;
  const r = rows.reduce((a, b) => (KLAIM_TAHAP.indexOf(tahap(b.tahap)) > KLAIM_TAHAP.indexOf(tahap(a.tahap)) ? b : a));
  const t = tahap(r.tahap);
  return {
    klaimId: r.id,
    noSep: r.noSep,
    tahap: t,
    statusBpjs: statusBpjs(r.statusBpjs),
    finalAt: iso(r.finalAt),
    terkirimAt: iso(terawal(r.terkirimBpjsAt, r.terkirimKemkesAt)),
    perluKonfirmasi: TAHAP_KONFIRMASI_REOPEN.includes(t),
  };
}

/** Dipanggil di transisi `reopen` (dalam tx). Lempar FORBIDDEN_STATE bila klaim final/terkirim belum dikonfirmasi. */
export async function pastikanBolehReopen(kunjunganId: string, konfirmasi: boolean, tx?: Tx): Promise<void> {
  const k = await klaimTerkait(kunjunganId, tx);
  if (!k?.perluKonfirmasi || konfirmasi) return;
  throw new AppError(
    "FORBIDDEN_STATE",
    k.tahap === "Terkirim"
      ? `Kunjungan ini sudah diklaim dan dikirim ke BPJS (SEP ${k.noSep}). Konfirmasi dulu bahwa tim klaim sudah diberi tahu sebelum membuka kembali rekam medis.`
      : `Klaim kunjungan ini sudah final (SEP ${k.noSep}). Konfirmasi dulu bahwa tim klaim sudah diberi tahu sebelum membuka kembali rekam medis.`,
    { klaimTerkait: k },
  );
}
