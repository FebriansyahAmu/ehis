// ANT2 — Seed mock antrean untuk melihat layout board saat ada data.
// Hanya dipakai bila store kosong (lihat seedAntrean di antreanStore). Saat backend
// ready → hapus seed; data nyata datang dari kiosk APM + WS Mobile JKN.

import { DOKTER_ONSITE, getPoli, estimasiDilayani } from "./onsiteMock";
import type {
  AntreanRecord,
  AntreanStatus,
  CaraBayar,
  JenisPasienAntrean,
  KirimStatus,
  PasienRefAntrean,
  SumberAntrean,
  TaskId,
  TaskLog,
} from "./types";

/** Override status kirim per task (untuk demo Monitoring ANT5). */
type TaskKirimOverride = Partial<Record<TaskId, { kirim: KirimStatus; attempts?: number; error?: string }>>;

function todayID(): string {
  return new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

interface SeedSpec {
  kodebooking: string;
  jenisPasien: JenisPasienAntrean;
  sumber: SumberAntrean;
  caraBayar: CaraBayar;
  pasien: PasienRefAntrean;
  noKartu?: string;
  noRujukan?: string;
  kodedokter: string;
  nomorAntrean: string;
  angkaAntrean: number;
  status: AntreanStatus;
  tasksDone: TaskId[];
  minsAgo: number;
  /** Menit tiap task sesudah ambil antrean (sejajar `tasksDone`); bawaan berjarak 1 menit. */
  menitTask?: number[];
  taskKirim?: TaskKirimOverride;
}

const SPECS: SeedSpec[] = [
  {
    kodebooking: "SEED-INT-018",
    jenisPasien: "Lama",
    sumber: "Onsite",
    caraBayar: "BPJS",
    pasien: { noRM: "RM-2025-018", nik: "3171041203680004", nama: "Bambang Sutrisno", tglLahir: "1968-03-12", kontak: "0812-3344-5566" },
    noKartu: "0001234567893",
    noRujukan: "RJKT/0001/0526",
    kodedokter: "D-INT-1",
    nomorAntrean: "I-3",
    angkaAntrean: 3,
    status: "MenungguPoli",
    tasksDone: [3],
    minsAgo: 26,
    // Demo Monitoring: push T3 sempat gagal ke WS BPJS (perlu re-send).
    taskKirim: { 3: { kirim: "gagal", attempts: 3, error: "Timeout WS BPJS updatewaktu (HTTP 504)" } },
  },
  {
    kodebooking: "SEED-UMU-007",
    jenisPasien: "Baru",
    sumber: "Onsite",
    caraBayar: "Umum",
    pasien: { nik: "3171042107950002", nama: "Putri Lestari", tglLahir: "1995-07-21", kontak: "0857-1122-3344" },
    kodedokter: "D-UMU-1",
    nomorAntrean: "U-7",
    angkaAntrean: 7,
    status: "MenungguAdmisi",
    tasksDone: [1],
    minsAgo: 9,
  },
  {
    kodebooking: "SEED-ANA-002",
    jenisPasien: "Baru",
    sumber: "Onsite",
    caraBayar: "BPJS",
    pasien: { nik: "3171045503190007", nama: "Rizki Ananda", tglLahir: "2019-03-15", kontak: "0813-9988-7766" },
    noKartu: "0009876543210",
    kodedokter: "D-ANA-1",
    nomorAntrean: "A-2",
    angkaAntrean: 2,
    status: "DipanggilAdmisi",
    tasksDone: [1],
    minsAgo: 13,
  },
  {
    kodebooking: "SEED-MAT-002",
    jenisPasien: "Lama",
    sumber: "MJKN",
    caraBayar: "Umum",
    pasien: { noRM: "RM-2025-022", nik: "3171043005720001", nama: "Slamet Riyadi", tglLahir: "1972-05-30", kontak: "0821-4455-6677" },
    kodedokter: "D-MAT-1",
    nomorAntrean: "M-2",
    angkaAntrean: 2,
    status: "MenungguPoli",
    tasksDone: [3],
    minsAgo: 18,
  },
  {
    kodebooking: "SEED-JAN-001",
    jenisPasien: "Lama",
    sumber: "Website",
    caraBayar: "BPJS",
    pasien: { noRM: "RM-2025-004", nik: "3171040211590003", nama: "Hartati Dewi", tglLahir: "1959-11-02", kontak: "0811-2233-4455" },
    noKartu: "0001234567894",
    noRujukan: "RJKT/0007/0526",
    kodedokter: "D-JAN-1",
    nomorAntrean: "J-1",
    angkaAntrean: 1,
    status: "Selesai",
    tasksDone: [3, 4, 5],
    minsAgo: 95,
    menitTask: [2, 41, 56],
    // Demo Monitoring: T5 belum sempat terkirim (pending di outbox).
    taskKirim: { 5: { kirim: "pending", attempts: 0 } },
  },
  {
    // Demo Antrean Farmasi: selesai poli + ada resep di Worklist (rj2-rx-1) → menunggu loket
    // farmasi. T6/T7 di-drive dari Worklist (telaah → serah), bukan dari board ini.
    kodebooking: "SEED-FAR-101",
    jenisPasien: "Lama",
    sumber: "Onsite",
    caraBayar: "BPJS",
    pasien: { noRM: "RM-2025-034", nik: "3171041507660005", nama: "Dewi Rahmawati", tglLahir: "1988-04-12", kontak: "0813-2211-9090" },
    noKartu: "0001234567895",
    noRujukan: "RJKT/0011/0526",
    kodedokter: "D-UMU-1",
    nomorAntrean: "U-8",
    angkaAntrean: 8,
    status: "MenungguFarmasi",
    tasksDone: [3, 4, 5],
    minsAgo: 38,
    menitTask: [1, 16, 28],
  },
  {
    // Demo Antrean Farmasi: pasien kedua dengan resep di Worklist (rj1-rx-1, RM-2025-021).
    kodebooking: "SEED-FAR-102",
    jenisPasien: "Lama",
    sumber: "MJKN",
    caraBayar: "BPJS",
    pasien: { noRM: "RM-2025-021", nik: "3171042809610006", nama: "Budiman Santoso", tglLahir: "1968-01-20", kontak: "0856-7788-1212" },
    noKartu: "0001234567896",
    noRujukan: "RJKT/0012/0526",
    kodedokter: "D-JAN-1",
    nomorAntrean: "J-2",
    angkaAntrean: 2,
    status: "MenungguFarmasi",
    tasksDone: [3, 4, 5],
    minsAgo: 52,
    menitTask: [3, 27, 44],
  },
];

function build(spec: SeedSpec): AntreanRecord {
  const dokter = DOKTER_ONSITE.find((d) => d.kode === spec.kodedokter)!;
  const poli = getPoli(dokter.poliKode)!;
  const createdAt = Date.now() - spec.minsAgo * 60_000;
  const tasks: TaskLog[] = spec.tasksDone.map((taskid, i) => {
    const o = spec.taskKirim?.[taskid];
    return {
      taskid,
      waktu: createdAt + (spec.menitTask?.[i] ?? i) * 60_000,
      kirim: o?.kirim ?? "terkirim",
      attempts: o?.attempts ?? 1,
      error: o?.error,
    };
  });
  return {
    kodebooking: spec.kodebooking,
    tanggal: todayID(),
    jenisPasien: spec.jenisPasien,
    sumber: spec.sumber,
    caraBayar: spec.caraBayar,
    pasien: spec.pasien,
    noKartu: spec.noKartu,
    noRujukan: spec.noRujukan,
    kodepoli: poli.kode,
    poli: poli.nama,
    kodedokter: dokter.kode,
    dokter: dokter.nama,
    nomorAntrean: spec.nomorAntrean,
    angkaAntrean: spec.angkaAntrean,
    estimasiDilayani: estimasiDilayani(dokter, spec.caraBayar),
    status: spec.status,
    tasks,
    createdAt,
  };
}

/** Bangun daftar antrean contoh (urutan apa adanya; board yang menyortir). */
export function buildSeedAntrean(): AntreanRecord[] {
  return SPECS.map(build);
}
