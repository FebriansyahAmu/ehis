// Pra-cek ungroupable iDRG lokal (EKL-FR-C3 · EKLAIM-WS-CONTRACTS C-E2) — dijalankan SEBELUM grouping supaya
// koder memperbaiki koding lebih dulu. Hasil grouper berawalan `36` = tidak bisa di-grouping (final ditolak).
// Aturan disimpan sebagai DATA (tabel di bawah), bukan percabangan kode, sehingga mudah ditambah saat daftar
// kode 36 resmi bertambah. Murni (tanpa I/O) — dipakai layar ruang kerja koding dan grouper data contoh.
// Pra-cek hanya peringatan: grouper E-Klaim tetap penentu akhir.

export interface TemuanPraCek {
  /** Kode hasil grouper yang akan muncul, mis. "3615229". */
  kode: string;
  judul: string;
  saran: string;
  /** Kode koding yang memicu temuan (untuk disorot di daftar). */
  kodeTerkait: string[];
}

export interface MasukanPraCek {
  dx: string[];
  px: string[];
  gender: "L" | "P";
  umurTahun: number | null;
}

// ── Pencocok kode ───────────────────────────────────────────

/** "O82.0" → 1582 (huruf × 100 + kategori) untuk membandingkan rentang kategori ICD-10. */
function nilaiKategori(kode: string): number | null {
  const m = /^([A-Z])(\d\d)/.exec(kode.toUpperCase());
  return m ? (m[1].charCodeAt(0) - 64) * 100 + Number(m[2]) : null;
}

function dalamKategori(kode: string, dari: string, sampai: string): boolean {
  const n = nilaiKategori(kode);
  const a = nilaiKategori(dari);
  const b = nilaiKategori(sampai);
  return n !== null && a !== null && b !== null && n >= a && n <= b;
}

/** Prosedur dalam rentang ICD-9-CM inklusif, mis. ("88.56", "88.51", "88.58"). */
function dalamRentangPx(kode: string, dari: string, sampai: string): boolean {
  const n = Number.parseFloat(kode);
  return Number.isFinite(n) && n >= Number.parseFloat(dari) && n <= Number.parseFloat(sampai);
}

const adaPx = (px: string[], rentang: [string, string][]) => px.filter((k) => rentang.some(([a, b]) => dalamRentangPx(k, a, b)));
/** Diagnosa dengan awalan kode tertentu, mis. "Z51.0" cocok "Z51.0" dan "Z510". */
const adaDx = (dx: string[], awalan: string[]) =>
  dx.filter((k) => awalan.some((a) => k.toUpperCase().replace(".", "").startsWith(a.toUpperCase().replace(".", ""))));

// ── Tabel aturan ────────────────────────────────────────────

const KHUSUS_PEREMPUAN: [string, string][] = [["O00", "O99"], ["N70", "N98"], ["C51", "C58"], ["D25", "D28"], ["Z32", "Z37"]];
const KHUSUS_LAKI: [string, string][] = [["N40", "N51"], ["C60", "C63"], ["D29", "D29"]];

/** Aturan "ada pemicu prosedur → wajib prosedur pelengkap". */
interface AturanPelengkap {
  kode: string;
  judul: string;
  saran: string;
  pemicu: [string, string][];
  wajib: [string, string][];
}

const PELENGKAP: AturanPelengkap[] = [
  {
    kode: "3612011",
    judul: "Ekstraksi katarak tanpa pemasangan lensa",
    saran: "Tambahkan kode pemasangan lensa intraokular 13.70–13.72.",
    pemicu: [["13.11", "13.69"]],
    wajib: [["13.70", "13.72"]],
  },
  {
    kode: "3615029",
    judul: "Kateterisasi jantung tanpa angiokardiografi",
    saran: "Tambahkan kode angiokardiografi/arteriografi koroner 88.51–88.58.",
    pemicu: [["37.21", "37.23"]],
    wajib: [["88.51", "88.58"]],
  },
  {
    kode: "3615129",
    judul: "Intervensi koroner perkutan tanpa kateterisasi jantung",
    saran: "Tambahkan kode kateterisasi jantung 37.21–37.23.",
    pemicu: [["00.66", "00.66"], ["36.06", "36.07"]],
    wajib: [["37.21", "37.23"]],
  },
  {
    kode: "3615229",
    judul: "Pemasangan stent tanpa jumlah stent",
    saran: "Tambahkan kode jumlah stent yang dipasang 00.45–00.48.",
    pemicu: [["36.06", "36.07"], ["39.90", "39.90"], ["00.55", "00.55"]],
    wajib: [["00.45", "00.48"]],
  },
  {
    kode: "3615329",
    judul: "Jumlah stent tanpa tindakan pemasangan stent",
    saran: "Tambahkan kode pemasangan stent (36.06/36.07, 39.90, atau 00.55), atau hapus kode jumlah stent.",
    pemicu: [["00.45", "00.48"]],
    wajib: [["36.06", "36.07"], ["39.90", "39.90"], ["00.55", "00.55"]],
  },
  {
    kode: "3615429",
    judul: "Angioplasti tanpa jumlah pembuluh darah",
    saran: "Tambahkan kode jumlah pembuluh darah 00.40–00.43.",
    pemicu: [["00.66", "00.66"], ["39.50", "39.50"]],
    wajib: [["00.40", "00.43"]],
  },
];

/**
 * Aturan pasangan diagnosa ⇄ prosedur (C-E2 "36001x9–36003x9"). Digit "x" = variasi tingkat dari grouper, jadi
 * kode ditampilkan apa adanya sebagai pola. Pemicu & wajib bisa diagnosa (awalan kode) atau prosedur (rentang).
 */
interface AturanPasangan {
  kode: string;
  judul: string;
  saran: string;
  pemicu: { dx?: string[]; px?: [string, string][] };
  wajib: { dx?: string[]; px?: [string, string][] };
}

const PASANGAN: AturanPasangan[] = [
  {
    kode: "36001x9",
    judul: "Sesi radioterapi tanpa prosedur radioterapi",
    saran: "Diagnosa Z51.0 (sesi radioterapi) wajib disertai prosedur radioterapi 92.20–92.27.",
    pemicu: { dx: ["Z51.0"] },
    wajib: { px: [["92.20", "92.27"]] },
  },
  {
    kode: "36002x9",
    judul: "Prosedur radioterapi tanpa diagnosa Z51.0",
    saran: "Tambahkan diagnosa Z51.0 (sesi radioterapi) untuk prosedur radioterapi 92.20–92.27.",
    pemicu: { px: [["92.20", "92.27"]] },
    wajib: { dx: ["Z51.0"] },
  },
  {
    kode: "36003x9",
    judul: "Kemoterapi tanpa diagnosa Z51.1",
    saran: "Tambahkan diagnosa Z51.1 (sesi kemoterapi) untuk prosedur kemoterapi 99.25.",
    pemicu: { px: [["99.25", "99.25"]] },
    wajib: { dx: ["Z51.1"] },
  },
];

function cocokPasangan(dx: string[], px: string[], s: AturanPasangan["pemicu"]): string[] {
  return [...(s.dx ? adaDx(dx, s.dx) : []), ...(s.px ? adaPx(px, s.px) : [])];
}

export function praCekIdrg({ dx, px, gender, umurTahun }: MasukanPraCek): TemuanPraCek[] {
  const temuan: TemuanPraCek[] = [];

  const salahKelamin = dx.filter((k) =>
    (gender === "L" ? KHUSUS_PEREMPUAN : KHUSUS_LAKI).some(([a, b]) => dalamKategori(k, a, b)),
  );
  if (salahKelamin.length > 0) {
    temuan.push({
      kode: "3611199",
      judul: "Diagnosa tidak sesuai jenis kelamin",
      saran: `Diagnosa ini khusus ${gender === "L" ? "perempuan" : "laki-laki"}, pasien ${gender === "L" ? "laki-laki" : "perempuan"}. Periksa kode atau identitas pasien.`,
      kodeTerkait: salahKelamin,
    });
  }

  if (umurTahun !== null) {
    const salahUmur = dx.filter(
      (k) => (dalamKategori(k, "P00", "P96") && umurTahun >= 1) || (dalamKategori(k, "O00", "O99") && (umurTahun < 10 || umurTahun > 60)),
    );
    if (salahUmur.length > 0) {
      temuan.push({
        kode: "3611299",
        judul: "Diagnosa tidak sesuai umur",
        saran: `Pasien berumur ${umurTahun} tahun. Diagnosa perinatal hanya untuk bayi < 1 tahun, diagnosa obstetri untuk umur 10–60 tahun.`,
        kodeTerkait: salahUmur,
      });
    }
  }

  for (const a of PELENGKAP) {
    const pemicu = adaPx(px, a.pemicu);
    if (pemicu.length > 0 && adaPx(px, a.wajib).length === 0) {
      temuan.push({ kode: a.kode, judul: a.judul, saran: a.saran, kodeTerkait: pemicu });
    }
  }

  for (const a of PASANGAN) {
    const pemicu = cocokPasangan(dx, px, a.pemicu);
    if (pemicu.length > 0 && cocokPasangan(dx, px, a.wajib).length === 0) {
      temuan.push({ kode: a.kode, judul: a.judul, saran: a.saran, kodeTerkait: pemicu });
    }
  }

  const rehab = dx.filter((k) => dalamKategori(k, "Z50", "Z50"));
  if (rehab.length > 0 && px.length === 0) {
    temuan.push({ kode: "3635129", judul: "Rehabilitasi tanpa prosedur", saran: "Tambahkan prosedur rehabilitasi yang dilakukan.", kodeTerkait: rehab });
  } else if (rehab.length > 0 && adaPx(px, [["89.01", "89.09"]]).length === 0) {
    temuan.push({
      kode: "3635929",
      judul: "Rehabilitasi tanpa kode konsultasi",
      saran: "Tambahkan kode konsultasi/evaluasi 89.01–89.09.",
      kodeTerkait: rehab,
    });
  }

  return temuan;
}
