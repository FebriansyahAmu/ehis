// ANT2 — Seed mock antrean untuk melihat layout board saat ada data.
// Hanya dipakai bila store kosong (lihat seedAntrean di antreanStore). Saat backend
// ready → hapus seed; data nyata datang dari kiosk APM + WS Mobile JKN.

import { cariLoket, formatNomor } from "./loketAntrean";
import { DOKTER_ONSITE, getPoli, estimasiDilayani } from "./onsiteMock";
import { getPosList } from "./posStore";
import type {
  AntreanRecord,
  AntreanStatus,
  CaraBayar,
  JenisPasienAntrean,
  KirimStatus,
  LoketAntrean,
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
  /** Kosong = nomor loket admisi: poli dan dokter dipilih di loket. */
  kodedokter?: string;
  /** Loket yang antreannya diikuti pasien; hurufnya mengikuti Pengaturan. */
  loket?: LoketAntrean;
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
    angkaAntrean: 3,
    status: "MenungguPoli",
    tasksDone: [3],
    minsAgo: 26,
    // Demo Monitoring: push T3 sempat gagal ke WS BPJS (perlu re-send).
    taskKirim: { 3: { kirim: "gagal", attempts: 3, error: "Timeout WS BPJS updatewaktu (HTTP 504)" } },
  },
  {
    // Pasien baru dari kiosk: nama dan poli diisi petugas, jadi task 1 belum bisa dilaporkan.
    kodebooking: "SEED-LOKET-002",
    jenisPasien: "Baru",
    sumber: "Onsite",
    caraBayar: "Umum",
    pasien: { nama: "" },
    loket: { pos: "RJ", loket: "RJ-01" },
    angkaAntrean: 1,
    status: "MenungguAdmisi",
    tasksDone: [1],
    minsAgo: 9,
    taskKirim: { 1: { kirim: "pending", attempts: 0 } },
  },
  {
    kodebooking: "SEED-LOKET-003",
    jenisPasien: "Baru",
    sumber: "Onsite",
    caraBayar: "Umum",
    pasien: { nama: "" },
    loket: { pos: "RJ", loket: "RJ-02" },
    angkaAntrean: 1,
    status: "MenungguAdmisi",
    tasksDone: [1],
    minsAgo: 5,
    taskKirim: { 1: { kirim: "pending", attempts: 0 } },
  },
  {
    kodebooking: "SEED-LOKET-001",
    jenisPasien: "Baru",
    sumber: "Onsite",
    caraBayar: "BPJS",
    pasien: { nama: "" },
    loket: { pos: "BPJS", loket: "BPJS-01" },
    angkaAntrean: 1,
    status: "DipanggilAdmisi",
    tasksDone: [1],
    minsAgo: 13,
    taskKirim: { 1: { kirim: "pending", attempts: 0 } },
  },
  {
    kodebooking: "SEED-MAT-002",
    jenisPasien: "Lama",
    sumber: "MJKN",
    caraBayar: "Umum",
    pasien: { noRM: "RM-2025-022", nik: "3171043005720001", nama: "Slamet Riyadi", tglLahir: "1972-05-30", kontak: "0821-4455-6677" },
    kodedokter: "D-MAT-1",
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
    angkaAntrean: 2,
    status: "MenungguFarmasi",
    tasksDone: [3, 4, 5],
    minsAgo: 52,
    menitTask: [3, 27, 44],
  },
];

/**
 * Booking Mobile JKN hari ini yang belum check-in, untuk mencoba "Check-in Mobile JKN" di anjungan.
 * Kodenya memuat tanggal hari ini seperti kode nyata, jadi disusun saat seed dibangun.
 */
function bookingMobileJkn(): SeedSpec[] {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const bersama = { sumber: "MJKN", caraBayar: "BPJS", status: "Booked", tasksDone: [] as TaskId[] } as const;
  return [
    {
      ...bersama,
      kodebooking: `${ymd}J101`,
      jenisPasien: "Lama",
      pasien: { noRM: "RM-2025-005", nik: "7172050312710003", nama: "Joko Prasetyo", tglLahir: "1971-03-12", kontak: "0812-5566-7788" },
      noKartu: "0001234567891",
      noRujukan: "RJKT/0021/1226",
      kodedokter: "D-JAN-2",
      angkaAntrean: 3,
      minsAgo: 14 * 60,
    },
    {
      // Belum ada nomor rujukan → anjungan mengarahkan ke loket admisi dulu.
      ...bersama,
      kodebooking: `${ymd}I102`,
      jenisPasien: "Lama",
      pasien: { noRM: "RM-2025-012", nik: "7172056207880012", nama: "Kartini Wulandari", tglLahir: "1988-07-22", kontak: "0813-7788-9900" },
      noKartu: "0001234567892",
      kodedokter: "D-INT-1",
      angkaAntrean: 4,
      minsAgo: 11 * 60,
    },
    {
      ...bersama,
      kodebooking: `${ymd}M103`,
      jenisPasien: "Baru",
      pasien: { nik: "3171046508930011", nama: "Nadia Safitri", tglLahir: "1993-08-25", kontak: "0857-3344-1122" },
      noKartu: "0001234567898",
      noRujukan: "RJKT/0024/1226",
      kodedokter: "D-MAT-1",
      angkaAntrean: 3,
      minsAgo: 9 * 60,
    },
    {
      ...bersama,
      kodebooking: `${ymd}P104`,
      jenisPasien: "Lama",
      pasien: { noRM: "RM-2025-007", nik: "7172041007520007", nama: "Hasan Basri", tglLahir: "1952-07-10", kontak: "0811-9090-1212" },
      noKartu: "0001234567899",
      noRujukan: "RJKT/0026/1226",
      kodedokter: "D-PAR-1",
      angkaAntrean: 1,
      status: "Batal",
      tasksDone: [99],
      minsAgo: 12 * 60,
      menitTask: [90],
    },
  ];
}

function build(spec: SeedSpec): AntreanRecord {
  const dokter = DOKTER_ONSITE.find((d) => d.kode === spec.kodedokter);
  const poli = getPoli(dokter?.poliKode ?? "");
  const awalan = cariLoket(getPosList(), spec.loket)?.loket.huruf ?? poli?.kode ?? "REG";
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
    kodepoli: poli?.kode,
    poli: poli?.nama ?? "",
    kodedokter: dokter?.kode,
    dokter: dokter?.nama ?? "",
    nomorAntrean: formatNomor(awalan, spec.angkaAntrean),
    angkaAntrean: spec.angkaAntrean,
    loket: spec.loket,
    estimasiDilayani: dokter && estimasiDilayani(dokter, spec.caraBayar),
    status: spec.status,
    tasks,
    createdAt,
  };
}

/** Bangun daftar antrean contoh (urutan apa adanya; board yang menyortir). */
export function buildSeedAntrean(): AntreanRecord[] {
  return [...SPECS, ...bookingMobileJkn()].map(build);
}
