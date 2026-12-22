// Hitungan tata letak layar display (murni, diuji): orientasi video dan jumlah kotak yang muat.

export type Orientasi = "landscape" | "potret";

/** Video persegi dianggap landscape. */
export function orientasi(lebar: number, tinggi: number): Orientasi {
  return tinggi > lebar ? "potret" : "landscape";
}

/** Semua ukuran dalam em, agar ikut membesar bersama teks di layar TV. */
export interface OpsiKisi {
  kolomMin: number;
  barisMin: number;
  celah: number;
}

export interface Kisi {
  kolom: number;
  baris: number;
}

/** Berapa kolom × baris kotak yang muat utuh di wadah; minimal 1 × 1. */
export function susunKisi(lebar: number, tinggi: number, em: number, { kolomMin, barisMin, celah }: OpsiKisi): Kisi {
  const muat = (ruang: number, ukuran: number) => Math.max(1, Math.floor((ruang + celah * em) / ((ukuran + celah) * em)));
  return em > 0 ? { kolom: muat(lebar, kolomMin), baris: muat(tinggi, barisMin) } : { kolom: 1, baris: 1 };
}

export function teksDurasi(detik: number): string {
  if (!Number.isFinite(detik) || detik <= 0) return "";
  const s = Math.round(detik);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function teksUkuran(byte: number): string {
  const mb = byte / 1_048_576;
  if (mb >= 1024) return `${(mb / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} GB`;
  return `${mb.toLocaleString("id-ID", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}
