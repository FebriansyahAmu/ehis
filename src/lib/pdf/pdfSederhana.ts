// Penyusun PDF sederhana (server) untuk dokumen klaim yang disusun dari rekam medis — tanpa dependensi luar.
// Lingkup sengaja kecil: A4 tegak, font standar Helvetica/Helvetica-Bold (WinAnsi, tanpa sematan font),
// blok teks, pasangan label–isi, judul bagian, dan tabel dengan bungkus baris & pindah halaman otomatis.
// KOP rumah sakit di halaman pertama, judul berjalan di halaman berikutnya, kaki + "Halaman i dari n".
// Karakter di luar WinAnsi diganti padanan ASCII (mis. ≥ → >=) agar tidak tampil sebagai kotak.
// Murni (Buffer + zlib) — diuji di pdfSederhana.test.ts.

import { deflateSync } from "node:zlib";

export interface KopPdf {
  nama: string;
  baris: string[];
}

export type BlokPdf =
  | { t: "judul"; teks: string }
  | { t: "teks"; teks: string; tebal?: boolean; kecil?: boolean; redup?: boolean }
  | { t: "kv"; isi: readonly (readonly [string, string])[] }
  | { t: "tabel"; kolom: readonly { judul: string; lebar: number; kanan?: boolean }[]; baris: readonly (readonly string[])[] }
  | { t: "spasi"; tinggi?: number }
  | { t: "garis" };

export interface DokumenPdf {
  judul: string;
  subjudul?: string;
  kop: KopPdf;
  blok: readonly BlokPdf[];
  /** Teks kaki kiri tiap halaman (mis. "Disusun EHIS dari RME · 9 Des 2026 10.15"). */
  kaki: string;
  dibuat?: Date;
}

// ── Metrik Helvetica (AFM, per 1000 em) untuk ASCII 32–126 ─────────────────────
const W_REG = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const W_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

// Unicode → kode WinAnsi 0x80–0x9F (sisanya Latin-1 sama dengan kodenya).
const WIN_ANSI: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89,
  0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95,
  0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};
const GANTI: Record<string, string> = { "≥": ">=", "≤": "<=", "→": "->", "←": "<-", "≠": "!=", "✓": "v", "\t": "    " };

/** Teks → daftar kode byte WinAnsi (karakter tak terwakili → padanan ASCII atau "?"). */
export function keWinAnsi(teks: string): number[] {
  const out: number[] = [];
  for (const ch of teks.normalize("NFC")) {
    const g = GANTI[ch];
    if (g !== undefined) {
      for (const c of g) out.push(c.charCodeAt(0));
      continue;
    }
    const cp = ch.codePointAt(0)!;
    if (cp >= 32 && cp <= 126) out.push(cp);
    else if (cp >= 0xa0 && cp <= 0xff) out.push(cp);
    else if (WIN_ANSI[cp]) out.push(WIN_ANSI[cp]);
    else if (cp < 32) continue;
    else out.push(63);
  }
  return out;
}

const lebarKode = (c: number, tebal: boolean) => (c >= 32 && c <= 126 ? (tebal ? W_BOLD : W_REG)[c - 32] : 556);

export function lebarTeks(teks: string, ukuran: number, tebal = false): number {
  return (keWinAnsi(teks).reduce((s, c) => s + lebarKode(c, tebal), 0) * ukuran) / 1000;
}

/** Bungkus teks ke lebar `maks` (pt). Baris baru eksplisit dipertahankan; kata terlalu panjang dipotong. */
export function bungkus(teks: string, ukuran: number, maks: number, tebal = false): string[] {
  const hasil: string[] = [];
  for (const para of teks.replace(/\r\n?/g, "\n").split("\n")) {
    let baris = "";
    for (const kata of para.split(/ +/)) {
      const calon = baris ? `${baris} ${kata}` : kata;
      if (lebarTeks(calon, ukuran, tebal) <= maks) {
        baris = calon;
        continue;
      }
      if (baris) hasil.push(baris);
      // Kata lebih panjang dari baris → potong per karakter.
      let sisa = kata;
      while (lebarTeks(sisa, ukuran, tebal) > maks && sisa.length > 1) {
        let n = sisa.length - 1;
        while (n > 1 && lebarTeks(sisa.slice(0, n), ukuran, tebal) > maks) n--;
        hasil.push(sisa.slice(0, n));
        sisa = sisa.slice(n);
      }
      baris = sisa;
    }
    hasil.push(baris);
  }
  return hasil;
}

function strPdf(teks: string): string {
  let s = "(";
  for (const c of keWinAnsi(teks)) {
    if (c === 40 || c === 41 || c === 92) s += `\\${String.fromCharCode(c)}`;
    else if (c > 126) s += `\\${c.toString(8).padStart(3, "0")}`;
    else s += String.fromCharCode(c);
  }
  return `${s})`;
}

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();

// ── Tata letak ───────────────────────────────────────────────────────────────
const LEBAR = 595.28;
const TINGGI = 841.89;
const KIRI = 42;
const KANAN = LEBAR - 42;
const ATAS = TINGGI - 40;
const BAWAH = 54;
const ISI = KANAN - KIRI;
const UKURAN = 9;
const LH = 1.38;

const WARNA = {
  teks: "0.13 0.15 0.18",
  redup: "0.39 0.43 0.48",
  aksen: "0.06 0.46 0.43", // teal
  garis: "0.82 0.85 0.88",
  kepala: "0.93 0.96 0.96",
};

class Penata {
  readonly halaman: string[][] = [];
  private ops: string[] = [];
  y = ATAS;
  private readonly judulBerjalan: string;

  constructor(judulBerjalan: string) {
    this.judulBerjalan = judulBerjalan;
    this.halamanBaru(true);
  }

  halamanBaru(pertama = false) {
    this.ops = [];
    this.halaman.push(this.ops);
    this.y = ATAS;
    if (!pertama) {
      this.teks(this.judulBerjalan, KIRI, this.y - 8, 8, true, WARNA.redup);
      this.y -= 14;
      this.garis(this.y, WARNA.garis);
      this.y -= 10;
    }
  }

  pastikan(tinggi: number) {
    if (this.y - tinggi < BAWAH) this.halamanBaru();
  }

  teks(t: string, x: number, y: number, ukuran: number, tebal = false, warna = WARNA.teks) {
    if (!t) return;
    this.ops.push(`BT ${warna} rg /${tebal ? "F2" : "F1"} ${n2(ukuran)} Tf ${n2(x)} ${n2(y)} Td ${strPdf(t)} Tj ET`);
  }

  garis(y: number, warna: string, x1 = KIRI, x2 = KANAN, tebal = 0.6) {
    this.ops.push(`${warna} RG ${n2(tebal)} w ${n2(x1)} ${n2(y)} m ${n2(x2)} ${n2(y)} l S`);
  }

  kotak(x: number, y: number, w: number, h: number, warna: string) {
    this.ops.push(`${warna} rg ${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re f`);
  }

  /** Paragraf mengalir (pindah halaman per baris). */
  paragraf(t: string, opts: { ukuran?: number; tebal?: boolean; warna?: string; x?: number; lebar?: number } = {}) {
    const u = opts.ukuran ?? UKURAN;
    const x = opts.x ?? KIRI;
    for (const b of bungkus(t, u, opts.lebar ?? ISI, opts.tebal)) {
      this.pastikan(u * LH);
      this.y -= u * LH;
      this.teks(b, x, this.y + u * 0.25, u, opts.tebal, opts.warna);
    }
  }
}

function kop(p: Penata, dok: DokumenPdf) {
  p.teks(dok.kop.nama, KIRI, p.y - 13, 13, true, WARNA.aksen);
  p.y -= 18;
  for (const b of dok.kop.baris.filter(Boolean)) {
    p.teks(b, KIRI, p.y - 8, 8, false, WARNA.redup);
    p.y -= 11;
  }
  p.y -= 4;
  p.garis(p.y, WARNA.aksen, KIRI, KANAN, 1.2);
  p.y -= 20;
  p.teks(dok.judul, KIRI, p.y, 13, true);
  p.y -= 6;
  if (dok.subjudul) {
    p.y -= 11;
    p.teks(dok.subjudul, KIRI, p.y, 8.5, false, WARNA.redup);
  }
  p.y -= 12;
}

function tabel(p: Penata, b: Extract<BlokPdf, { t: "tabel" }>) {
  const total = b.kolom.reduce((s, k) => s + k.lebar, 0) || 1;
  const lebar = b.kolom.map((k) => (k.lebar / total) * ISI);
  const pad = 3;
  const u = 8;
  const lh = u * LH;

  const kepala = () => {
    const sel = b.kolom.map((k, i) => bungkus(k.judul, u, lebar[i] - pad * 2, true));
    const h = Math.max(...sel.map((s) => s.length)) * lh + pad * 2;
    p.pastikan(h + lh * 2);
    p.kotak(KIRI, p.y - h, ISI, h, WARNA.kepala);
    let x = KIRI;
    sel.forEach((baris, i) => {
      baris.forEach((t, j) => {
        const w = lebarTeks(t, u, true);
        const tx = b.kolom[i].kanan ? x + lebar[i] - pad - w : x + pad;
        p.teks(t, tx, p.y - pad - (j + 1) * lh + u * 0.3, u, true);
      });
      x += lebar[i];
    });
    p.y -= h;
  };

  kepala();
  for (const r of b.baris) {
    const sel = b.kolom.map((_, i) => bungkus(r[i] ?? "", u, lebar[i] - pad * 2));
    const n = Math.max(1, ...sel.map((s) => s.length));
    const h = n * lh + pad * 2;
    if (p.y - h < BAWAH) {
      p.halamanBaru();
      kepala();
    }
    let x = KIRI;
    sel.forEach((baris, i) => {
      baris.forEach((t, j) => {
        const w = lebarTeks(t, u);
        const tx = b.kolom[i].kanan ? x + lebar[i] - pad - w : x + pad;
        p.teks(t, tx, p.y - pad - (j + 1) * lh + u * 0.3, u);
      });
      x += lebar[i];
    });
    p.y -= h;
    p.garis(p.y, WARNA.garis, KIRI, KANAN, 0.4);
  }
  p.y -= 6;
}

function kv(p: Penata, isi: Extract<BlokPdf, { t: "kv" }>["isi"]) {
  const lebarLabel = ISI * 0.28;
  for (const [label, nilai] of isi) {
    const lab = bungkus(label, UKURAN, lebarLabel - 8);
    const val = bungkus(nilai || "-", UKURAN, ISI - lebarLabel);
    const n = Math.max(lab.length, val.length);
    for (let i = 0; i < n; i++) {
      p.pastikan(UKURAN * LH);
      p.y -= UKURAN * LH;
      const yb = p.y + UKURAN * 0.25;
      if (lab[i]) p.teks(lab[i], KIRI, yb, UKURAN, false, WARNA.redup);
      if (val[i]) p.teks(val[i], KIRI + lebarLabel, yb, UKURAN);
    }
    p.y -= 1.5;
  }
  p.y -= 4;
}

function tanggalPdf(d: Date): string {
  const z = (v: number) => String(v).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z`;
}

/** Susun dokumen menjadi PDF 1.4 (Buffer). */
export function buatPdf(dok: DokumenPdf): Buffer {
  const p = new Penata(dok.judul);
  kop(p, dok);

  for (const b of dok.blok) {
    switch (b.t) {
      case "judul":
        p.pastikan(30);
        p.y -= 8;
        p.paragraf(b.teks, { ukuran: 10.5, tebal: true, warna: WARNA.aksen });
        p.y -= 3;
        p.garis(p.y, WARNA.garis);
        p.y -= 4;
        break;
      case "teks":
        p.paragraf(b.teks, { ukuran: b.kecil ? 8 : UKURAN, tebal: b.tebal, warna: b.redup ? WARNA.redup : WARNA.teks });
        p.y -= 3;
        break;
      case "kv":
        kv(p, b.isi);
        break;
      case "tabel":
        tabel(p, b);
        break;
      case "spasi":
        p.y -= b.tinggi ?? 8;
        break;
      case "garis":
        p.pastikan(8);
        p.y -= 4;
        p.garis(p.y, WARNA.garis);
        p.y -= 4;
        break;
    }
  }

  // Kaki + nomor halaman (jumlah halaman baru diketahui sekarang).
  const total = p.halaman.length;
  p.halaman.forEach((ops, i) => {
    ops.push(`${WARNA.garis} RG 0.5 w ${KIRI} ${BAWAH - 18} m ${n2(KANAN)} ${BAWAH - 18} l S`);
    const kaki = bungkus(dok.kaki, 7, ISI - 80)[0] ?? "";
    ops.push(`BT ${WARNA.redup} rg /F1 7 Tf ${KIRI} ${BAWAH - 28} Td ${strPdf(kaki)} Tj ET`);
    const hal = `Halaman ${i + 1} dari ${total}`;
    ops.push(`BT ${WARNA.redup} rg /F1 7 Tf ${n2(KANAN - lebarTeks(hal, 7))} ${BAWAH - 28} Td ${strPdf(hal)} Tj ET`);
  });

  // ── Objek PDF ──
  const objek: Buffer[] = [];
  const tambah = (isi: string | Buffer) => {
    objek.push(typeof isi === "string" ? Buffer.from(isi, "latin1") : isi);
    return objek.length; // nomor objek (1-based)
  };
  const nCatalog = tambah(""); // diisi belakangan
  const nPages = tambah("");
  const nF1 = tambah("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const nF2 = tambah("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const nInfo = tambah(`<< /Title ${strPdf(dok.judul)} /Producer (EHIS) /Creator (EHIS E-Klaim) /CreationDate (${tanggalPdf(dok.dibuat ?? new Date())}) >>`);

  const kids: number[] = [];
  for (const ops of p.halaman) {
    const isi = deflateSync(Buffer.from(ops.join("\n"), "latin1"));
    const nIsi = tambah(Buffer.concat([Buffer.from(`<< /Length ${isi.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), isi, Buffer.from("\nendstream", "latin1")]));
    kids.push(
      tambah(
        `<< /Type /Page /Parent ${nPages} 0 R /MediaBox [0 0 ${LEBAR} ${TINGGI}] /Resources << /Font << /F1 ${nF1} 0 R /F2 ${nF2} 0 R >> >> /Contents ${nIsi} 0 R >>`,
      ),
    );
  }
  objek[nCatalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${nPages} 0 R >>`, "latin1");
  objek[nPages - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`, "latin1");

  const bagian: Buffer[] = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let posisi = bagian[0].length;
  const offset: number[] = [];
  objek.forEach((isi, i) => {
    offset.push(posisi);
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), isi, Buffer.from("\nendobj\n", "latin1")]);
    bagian.push(b);
    posisi += b.length;
  });
  const xref = [`xref\n0 ${objek.length + 1}\n`, "0000000000 65535 f \n", ...offset.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  bagian.push(Buffer.from(`${xref}trailer\n<< /Size ${objek.length + 1} /Root ${nCatalog} 0 R /Info ${nInfo} 0 R >>\nstartxref\n${posisi}\n%%EOF\n`, "latin1"));
  return Buffer.concat(bagian);
}
