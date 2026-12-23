// ANT1.1 — Kontrak data antrean + TaskID Antrol BPJS.
// Acuan: docs/FLOW-RJ-ONSITE.md · docs/API-ANTREAN.md · contracts/WS-ANTREAN-RS.md.

export type TaskId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 99;

export type JenisPasienAntrean = "Baru" | "Lama";
export type SumberAntrean = "Onsite" | "MJKN" | "Website";
export type CaraBayar = "BPJS" | "Umum";
export type KirimStatus = "pending" | "terkirim" | "gagal";

export type AntreanStatus =
  | "Booked"          // baru ambil antrean (kiosk)
  | "MenungguAdmisi"  // T1 (Baru) — antre ke loket
  | "DipanggilAdmisi" // nomor dipanggil (tanpa task)
  | "DilayaniAdmisi"  // T2 — modal Lengkapi Data dibuka
  | "MenungguPoli"    // T3 — selesai admisi / auto (Lama)
  | "DilayaniPoli"    // T4 — dipanggil poli
  | "MenungguFarmasi" // T5 (ada resep)
  | "Selesai"         // T5 tanpa resep / T7 dengan resep
  | "TidakHadir"      // T99
  | "Batal";          // T99

// TaskLog — satu entri per taskid (idempoten per kodebooking+taskid).
export interface TaskLog {
  taskid: TaskId;
  waktu: number;        // timestamp ms (waktu kejadian asli)
  kirim: KirimStatus;   // status push ke BPJS updatewaktu (outbox)
  attempts: number;
  error?: string;
}

export interface PasienRefAntrean {
  noRM?: string;        // kosong bila pasien baru belum punya norm
  nik?: string;
  nama: string;
  tglLahir?: string;
  kontak?: string;
}

export interface LoketAntrean {
  pos: string;
  loket: string;
}

export interface AntreanRecord {
  kodebooking: string;
  tanggal: string;              // display id (hari ini)
  jenisPasien: JenisPasienAntrean;
  sumber: SumberAntrean;
  caraBayar: CaraBayar;
  pasien: PasienRefAntrean;
  noKartu?: string;             // BPJS
  noRujukan?: string;           // rujukan/surat kontrol
  kodepoli?: string;
  poli: string;
  kodedokter?: string;
  dokter: string;
  nomorAntrean: string;         // loket admisi "A-12" · poliklinik "JAN-03"
  angkaAntrean: number;
  /** Antrean loket yang diikuti pasien baru; pasien lama langsung ke poli tanpa loket. */
  loket?: LoketAntrean;
  estimasiDilayani?: number;    // ms
  status: AntreanStatus;
  tasks: TaskLog[];
  createdAt: number;
}
