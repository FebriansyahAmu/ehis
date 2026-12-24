import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import type { KirimTask, TaskId } from "@/lib/schemas/antrean/nilai";
import type { LoketDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

export const antreanUji = (isi: Partial<AntreanDTO> & Pick<AntreanDTO, "id" | "createdAt">): AntreanDTO => ({
  kodebooking: `20261223${isi.id.toUpperCase()}`,
  nomor: isi.id,
  nomorPoli: null,
  nomorFarmasi: null,
  tanggal: "2026-12-23",
  sumber: "Onsite",
  jenisPasien: "Baru",
  caraBayar: "BPJS",
  prioritas: false,
  status: "MenungguAdmisi",
  statusAt: isi.createdAt,
  panggilanKe: 0,
  dipanggilAt: null,
  dilewatiAt: null,
  estimasiAt: null,
  alasanBatal: null,
  pasien: null,
  poli: null,
  dokter: null,
  loket: null,
  loketPemanggil: null,
  kunjunganId: null,
  tasks: [],
  version: 1,
  updatedAt: isi.createdAt,
  ...isi,
});

export const taskUji = (
  taskid: TaskId,
  waktu: string,
  kirim: KirimTask = "terkirim",
  galat: string | null = null,
): TaskDTO => ({
  id: `t-${taskid}`,
  taskid,
  waktu,
  kirim,
  percobaan: 0,
  antreAt: waktu,
  terkirimAt: null,
  mode: null,
  galat,
});

type LoketUji = NonNullable<AntreanDTO["loket"]>;

export const sesiUji = (loket: LoketUji, isi: Partial<SesiLoketDTO> = {}): SesiLoketDTO => ({
  id: `s-${loket.id}`,
  layanan: "Admisi",
  loket: { ...loket, posId: "pos-1", pos: "Pos 1" },
  petugas: "Petugas A",
  milikSaya: true,
  jenisPasien: "Semua",
  dibukaAt: "2026-12-23T00:00:00.000Z",
  ditutupAt: null,
  ...isi,
});

export const posUji = (loket: LoketUji[], isi: Partial<LoketDTO> = {}): PosDTO => ({
  id: "pos-1",
  nama: "Pos 1",
  layanan: "Admisi",
  urutan: 0,
  kelompokPasienBaru: ["Umum"],
  poliIds: [],
  depo: [],
  loket: loket.map((l, urutan) => ({ ...l, posId: "pos-1", terimaNomor: true, urutan, version: 0, ...isi })),
  version: 0,
});
