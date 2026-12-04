/**
 * Notasi kode E-Klaim C-T5 — murni, tanpa DB/jaringan (dipakai koding iDRG/INA-CBG dan pembacaan balik
 * koding INA-CBG sesudah import).
 *
 * • `#` = pemisah; diagnosa pertama = diagnosa utama · `X+N` = prosedur X dilakukan N kali ·
 *   kode berulang = setting operasi berbeda (`86.22+2#86.22`).
 * • `#` saja = hapus semua · `""` = tanpa perubahan. Daftar kosong SELALU dikirim `#`.
 */

export interface KodeBerjumlah {
  kode: string;
  jumlah: number;
}

const MAKS_JUMLAH = 99;

/** Daftar → notasi. Jumlah hanya ditulis untuk prosedur (`+N`, N > 1); daftar kosong = `#`. */
export function bangunNotasi(daftar: readonly KodeBerjumlah[], jenis: "dx" | "px"): string {
  if (daftar.length === 0) return "#";
  return daftar.map((d) => (jenis === "px" && d.jumlah > 1 ? `${d.kode}+${d.jumlah}` : d.kode)).join("#");
}

/**
 * Notasi → daftar (urutan dipertahankan). `""`/`#`/`null` = kosong. Kode dirapikan huruf besar; `+N` di luar
 * 1–99 dibatasi ke rentang itu. Bagian kosong (`A##B`) dilewati.
 */
export function uraiNotasi(notasi: string | null | undefined): KodeBerjumlah[] {
  const t = (notasi ?? "").trim();
  if (t === "" || t === "#") return [];
  const hasil: KodeBerjumlah[] = [];
  for (const bagian of t.split("#")) {
    const s = bagian.trim();
    if (!s) continue;
    const m = /^(.+?)\+(\d+)$/.exec(s);
    const kode = (m ? m[1] : s).trim().toUpperCase();
    if (!kode) continue;
    const jumlah = m ? Math.min(MAKS_JUMLAH, Math.max(1, Number(m[2]))) : 1;
    hasil.push({ kode, jumlah });
  }
  return hasil;
}

/** Tanda isi (urutan + kode + jumlah) — sama = E-Klaim tidak perlu dipanggil. */
export const tandaKode = (rows: readonly KodeBerjumlah[]) => rows.map((r) => `${r.kode}+${r.jumlah}`).join("#");

/** Setting ke-N untuk kode yang muncul lebih dari sekali (null bila hanya sekali). */
export function grupSettingKe(kodes: readonly string[], i: number): number | null {
  const kode = kodes[i];
  if (kodes.filter((k) => k === kode).length < 2) return null;
  return kodes.slice(0, i + 1).filter((k) => k === kode).length;
}
