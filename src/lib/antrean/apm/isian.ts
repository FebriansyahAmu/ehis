// Isian anjungan (APM): format ketikan, pembacaan tanggal, dan penyamaran data pribadi.
// Murni: tanpa DOM dan tanpa jam sistem (waktu kini selalu dikirim pemanggil).

const BULAN = [
  "januari", "februari", "maret", "april", "mei", "juni",
  "juli", "agustus", "september", "oktober", "november", "desember",
];

const dua = (n: number) => String(n).padStart(2, "0");

export const hanyaAngka = (s: string) => s.replace(/\D/g, "");

/** Kode booking apa pun bentuk ketikannya: huruf besar, tanpa spasi atau tanda hubung. */
export const normalKode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Ketikan angka → "12/03/1968". Garis miring baru muncul bersama angka sesudahnya agar bisa dihapus. */
export function maskTanggal(ketikan: string): string {
  const a = hanyaAngka(ketikan).slice(0, 8);
  return [a.slice(0, 2), a.slice(2, 4), a.slice(4)].filter(Boolean).join("/");
}

/** ISO bila tanggalnya benar-benar ada di kalender (31/02 ditolak), selain itu null. */
function isoSah(tahun: number, bulan: number, hari: number): string | null {
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan - 1 || d.getUTCDate() !== hari) return null;
  return `${tahun}-${dua(bulan)}-${dua(hari)}`;
}

export const isoHari = (d: Date) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

/** "12/03/1968" → ISO. null bila belum lengkap, tidak ada di kalender, atau di masa depan. */
export function lahirDariKetikan(ketikan: string, kini: Date): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ketikan);
  if (!m) return null;
  const iso = isoSah(Number(m[3]), Number(m[2]), Number(m[1]));
  return iso !== null && iso >= "1900-01-01" && iso <= isoHari(kini) ? iso : null;
}

/** Tanggal di data pasien: ISO ("1968-03-12") atau teks ("12 Maret 1968"). */
export function tanggalDariData(teks: string | undefined): string | null {
  if (!teks) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(teks);
  if (iso) return isoSah(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const kata = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(teks.trim());
  if (!kata) return null;
  const bulan = BULAN.indexOf(kata[2].toLowerCase()) + 1;
  return bulan > 0 ? isoSah(Number(kata[3]), bulan, Number(kata[1])) : null;
}

/** Nama depan utuh, sisanya inisial: "Bambang Sutrisno" → "Bambang S.". Layar anjungan terlihat orang lain. */
export function namaTersamar(nama: string): string {
  const [depan = "", ...sisa] = nama.trim().split(/\s+/);
  return [depan, ...sisa.map((k) => `${k.charAt(0).toUpperCase()}.`)].join(" ");
}
