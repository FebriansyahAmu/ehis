import "server-only";

/**
 * Cetak klaim — C-A17 `claim_print` (C-M27). EG-32: setiap cetak tercatat di log akses rekam medis.
 *
 * Aturan:
 * • Hanya klaim Final/Terkirim — E-Klaim menolak cetak klaim yang belum final.
 * • PDF dari E-Klaim diteruskan ke pengguna dan TIDAK disimpan di EHIS (penyimpanan berkas klaim = C-S09).
 *   Isi wajib berawalan `%PDF-`; jawaban lain ditolak supaya berkas rusak tidak sampai ke pengguna.
 * • Baca-saja: klaim & versinya tidak berubah. Galat kelas tahap (E-Klaim menyatakan belum final padahal
 *   EHIS mencatat final) → tarik `get_claim_data` di dalam kunci SEP (EKL-R11); galat lain langsung
 *   dikembalikan tanpa ditulis ke header klaim.
 * • Jejak: audit panggilan `claim_print` (EKL-R9, tanpa payload) + log akses baca (route, domain eklaim-cetak).
 */

import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import { tahapDari } from "./klaimMapper";
import { muatKlaim } from "./klaimService";
import { galatKeAppError, panggilTeraudit } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { gagal, konteks, sudahFinalKlaim } from "./langkahKlaim";

export interface PdfKlaim {
  isi: Buffer;
  namaFile: string;
  /** Subjek log akses rekam medis. */
  kunjunganId: string;
  patientId: string;
}

const MSG_BELUM_FINAL = "Klaim belum final — cetak klaim tersedia sesudah final klaim";

/** Base64 dari E-Klaim → PDF. Awalan data URI & spasi/baris baru diabaikan. Null bila bukan PDF. */
export function pdfDariBase64(b64: string): Buffer | null {
  const isi = Buffer.from(b64.trim().replace(/^data:[^,]*,/, ""), "base64");
  return isi.subarray(0, 5).toString("latin1") === "%PDF-" ? isi : null;
}

export async function cetakKlaim(id: string, actor: Actor): Promise<PdfKlaim> {
  const awal = await muatKlaim(id);
  if (!sudahFinalKlaim(tahapDari(awal.tahap))) throw Errors.forbiddenState(MSG_BELUM_FINAL);

  return denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    if (!sudahFinalKlaim(tahapDari(k.tahap))) throw Errors.forbiddenState(MSG_BELUM_FINAL);

    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, METHOD.claimPrint, { nomor_sep: k.noSep });
    if (!h.ok) {
      if (h.error.kelas === "tahap") {
        // Teks katalog (mis. E2011 "tidak bisa diubah") bicara soal ubah; untuk cetak, alasannya klaim belum final.
        await gagal(k, pc, { ...h.error, pesan: "Klaim belum final di E-Klaim — cetak klaim hanya untuk klaim final" }, METHOD.claimPrint);
      }
      throw galatKeAppError(h.error, METHOD.claimPrint);
    }

    const isi = pdfDariBase64(h.respons.data);
    if (!isi) throw Errors.upstream("E-Klaim mengembalikan berkas cetak yang bukan PDF — coba lagi, atau cetak dari aplikasi E-Klaim");
    return { isi, namaFile: `klaim-${k.noSep}.pdf`, kunjunganId: k.kunjunganUtamaId, patientId: k.patientId };
  });
}
