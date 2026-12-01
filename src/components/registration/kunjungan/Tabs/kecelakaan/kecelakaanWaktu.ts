// Tanggal & jam kejadian = tanggal KALENDER + jam DINDING (tanpa zona) — disimpan "YYYY-MM-DD"
// dan "HH:MM" apa adanya. Tidak ada `new Date("YYYY-MM-DD…")` (ditafsirkan UTC/lokal tergantung
// bentuk string → bisa bergeser sehari); format & hitungan memakai angka kalender langsung.

const pad = (n: number) => String(n).padStart(2, "0");

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

function tanggalAda(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  const hari = [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d <= hari[m - 1];
}

/** Tanggal & jam dinding perangkat sekarang (zona perangkat = zona RS). */
export function sekarang(): { ymd: string; hm: string } {
  const n = new Date();
  return {
    ymd: `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`,
    hm: `${pad(n.getHours())}:${pad(n.getMinutes())}`,
  };
}

/** Geser tanggal kalender n hari (aritmetika kalender, aman lintas bulan/tahun). */
export function geserTanggal(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export type HasilUrai = { ok: true; nilai: string } | { ok: false; pesan: string };

/**
 * Tanggal kejadian diketik: 12/03/2026 · 12-03-2026 · 12032026 · 2026-03-12.
 * null = kosong. Tidak boleh di masa depan; tahun ≥ 2000.
 */
export function uraiTanggal(teks: string): HasilUrai | null {
  const s = teks.trim();
  if (!s) return null;
  const contoh = "contoh 12/03/2026";
  let d: number, m: number, y: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const bagian = s.split(/[\s/.\-]+/).filter(Boolean);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (/^\d{8}$/.test(s)) [d, m, y] = [Number(s.slice(0, 2)), Number(s.slice(2, 4)), Number(s.slice(4))];
  else if (bagian.length === 3 && bagian.every((b) => /^\d+$/.test(b))) {
    if (bagian[2].length !== 4) return { ok: false, pesan: `Tulis tahun 4 digit — ${contoh}` };
    [d, m, y] = bagian.map(Number);
  } else return { ok: false, pesan: `Format tanggal tidak dikenali — ${contoh}` };

  if (m < 1 || m > 12) return { ok: false, pesan: `Bulan harus 01–12 — ${contoh}` };
  if (!tanggalAda(y, m, d)) return { ok: false, pesan: "Tanggal tersebut tidak ada di kalender" };
  if (y < 2000) return { ok: false, pesan: "Tahun sebelum 2000 — periksa kembali" };
  const ymd = `${y}-${pad(m)}-${pad(d)}`;
  if (ymd > sekarang().ymd) return { ok: false, pesan: "Tanggal kejadian tidak boleh di masa depan" };
  return { ok: true, nilai: ymd };
}

/** Jam diketik: 14:30 · 14.30 · 1430 · 9:05 → "HH:MM". null = kosong. */
export function uraiJam(teks: string): HasilUrai | null {
  const s = teks.trim();
  if (!s) return null;
  const r = /^(\d{1,2})[:.]?(\d{2})$/.exec(s);
  if (!r) return { ok: false, pesan: "Format jam 24-jam, contoh 14:30" };
  const h = Number(r[1]);
  const mi = Number(r[2]);
  if (h > 23 || mi > 59) return { ok: false, pesan: "Jam 00–23 dan menit 00–59" };
  return { ok: true, nilai: `${pad(h)}:${pad(mi)}` };
}

/** "2026-03-12" → "12/03/2026" (teks isian). */
export function keTeksTanggal(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** "2026-03-12" → "12 Maret 2026"; selain format itu dikembalikan apa adanya. */
export function fmtTanggalPanjang(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : ymd;
}

/** Tanggal + jam dinding → menit naif (untuk selisih antar waktu dinding yang sama zonanya). */
function menitNaif(ymd: string, hm: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  const [h, mi] = hm.split(":").map(Number);
  return Date.UTC(y, m - 1, d, h, mi) / 60_000;
}

export type NadaBatas = "kosong" | "aman" | "segera" | "lewat";

/**
 * Batas Laporan Tahap I (KK1) = kejadian + 2×24 jam (Permenaker 5/2021 jo 1/2025).
 * Jam kejadian kosong → dihitung dari 00:00 (paling ketat) dan disebutkan.
 */
export function batasLaporKk(
  tanggal: string,
  waktu: string,
  kini: { ymd: string; hm: string } = sekarang(),
): { nada: NadaBatas; judul: string; ket: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    return { nada: "kosong", judul: "Isi tanggal kejadian", ket: "Batas lapor dihitung 2×24 jam sejak kejadian." };
  }
  const jam = /^\d{2}:\d{2}$/.test(waktu) ? waktu : "00:00";
  const tglBatas = geserTanggal(tanggal, 2);
  const label = `${fmtTanggalPanjang(tglBatas)} pukul ${jam}`;
  const asumsi = waktu ? "" : " Jam kejadian belum diisi — dihitung dari 00:00.";
  const sisa = menitNaif(tglBatas, jam) - menitNaif(kini.ymd, kini.hm);
  if (sisa <= 0) return { nada: "lewat", judul: "Batas lapor terlewat", ket: `Jatuh tempo ${label}.${asumsi}` };
  const j = Math.floor(sisa / 60);
  const mnt = sisa % 60;
  return {
    nada: j < 12 ? "segera" : "aman",
    judul: `Sisa ${j} jam ${mnt} menit`,
    ket: `Batas ${label}.${asumsi}`,
  };
}
