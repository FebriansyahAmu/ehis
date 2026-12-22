// ANT2 — Mock katalog Pos Antrian → Loket untuk board admisi.
// Mock-first: CRUD pos & loket dikelola di ANT3 (Pengaturan). Saat backend ready
// → swap ke tabel `pos_antrian` / `loket`. UI board tidak berubah.

export interface LoketRef {
  kode: string;
  nama: string;
  /** Huruf nomor struk, unik di semua pos: "A" → A-01, A-02. Diisi posStore. */
  huruf: string;
  /** Tidak menerima nomor baru dari anjungan (mis. tidak dijaga hari ini). */
  tutup?: boolean;
}

export interface PosAntrian {
  kode: string;
  nama: string;
  loket: LoketRef[];
}

export const POS_ANTRIAN: ReadonlyArray<Omit<PosAntrian, "loket"> & { loket: Omit<LoketRef, "huruf">[] }> = [
  {
    kode: "RJ",
    nama: "Pendaftaran Rawat Jalan",
    loket: [
      { kode: "RJ-01", nama: "Loket 1" },
      { kode: "RJ-02", nama: "Loket 2" },
      { kode: "RJ-03", nama: "Loket 3" },
    ],
  },
  {
    kode: "BPJS",
    nama: "Pendaftaran BPJS",
    loket: [
      { kode: "BPJS-01", nama: "Loket BPJS 1" },
      { kode: "BPJS-02", nama: "Loket BPJS 2" },
    ],
  },
  {
    kode: "PRI",
    nama: "Loket Prioritas (Lansia / Disabilitas)",
    loket: [{ kode: "PRI-01", nama: "Loket Prioritas" }],
  },
];
