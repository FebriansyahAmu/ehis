// Cari rujukan masuk (V-Claim) dari FKTP dan FKRTL SEKALIGUS — dua endpoint terpisah dipanggil
// paralel lalu digabung. "Tidak ditemukan" (201) di satu asal itu normal; galat lain dicatat per
// asal tanpa menyembunyikan hasil asal lainnya. Dipakai halaman Rujukan BPJS dan tab Surat Rujukan
// di detail kunjungan registrasi (satu logika, dua pintu).

import { getRujukan, listRujukanByPeserta } from "@/lib/bpjs/vClaimRujukan";
import type { BPJSError, RujukanRecord } from "@/lib/bpjs/bpjsShared";
import { GALAT_KONEKSI, modeDari, urutTerbaru, type Asal, type ModeCari } from "./rujukanShared";

type HasilAsal = { asal: Asal; list: RujukanRecord[] } | { asal: Asal; error: BPJSError };

async function cariDiAsal(q: string, mode: ModeCari, asal: Asal): Promise<HasilAsal> {
  try {
    const res = mode === "rujukan" ? await getRujukan(q, asal) : await listRujukanByPeserta(q, asal);
    if (res.ok) {
      const v = res.value.response;
      return { asal, list: Array.isArray(v) ? v : v ? [v] : [] };
    }
    if (res.error.type === "BPJSMetaError" && res.error.code === "201") return { asal, list: [] };
    return { asal, error: res.error };
  } catch {
    return { asal, error: GALAT_KONEKSI };
  }
}

export interface HasilCariMasuk {
  mode: ModeCari;
  /** Gabungan FKTP + FKRTL, terbaru dulu. */
  list: RujukanRecord[];
  /** Asal yang gagal dimuat (bukan "tidak ditemukan"). */
  gagal: { asal: Asal; error: BPJSError }[];
}

/** `kata` = No. kartu (13 digit) atau No. rujukan — jenisnya dikenali otomatis. */
export async function cariRujukanMasuk(kata: string): Promise<HasilCariMasuk> {
  const mode = modeDari(kata);
  const semua = await Promise.all((["FKTP", "FKRTL"] as const).map((a) => cariDiAsal(kata, mode, a)));
  return {
    mode,
    list: urutTerbaru(semua.flatMap((h) => ("list" in h ? h.list : []))),
    gagal: semua.flatMap((h) => ("error" in h ? [{ asal: h.asal, error: h.error }] : [])),
  };
}
