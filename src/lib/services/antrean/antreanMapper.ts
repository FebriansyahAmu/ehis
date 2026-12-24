import { kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { nomorDatang, nomorFarmasi, nomorPoli } from "@/lib/antrean/nomorAntrean";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import type {
  CaraBayar,
  JenisPasien,
  KirimTask,
  StatusAntrean,
  SumberAntrean,
  TaskId,
} from "@/lib/schemas/antrean/nilai";
import { namaTampilPegawai } from "@/lib/services/actorName";

type TaskEntity = AntreanEntity["tasks"][number];

const iso = (d: Date | null): string | null => d?.toISOString() ?? null;

function toTaskDTO(t: TaskEntity): TaskDTO {
  return {
    id: t.id,
    taskid: t.taskid as TaskId,
    waktu: t.waktu.toISOString(),
    kirim: t.kirim as KirimTask,
    percobaan: t.percobaan,
    antreAt: t.antreAt.toISOString(),
    terkirimAt: iso(t.terkirimAt),
    mode: t.mode,
    galat: t.galat,
  };
}

const terakhirDiubah = (a: AntreanEntity): Date =>
  new Date(Math.max(a.updatedAt.getTime(), ...a.tasks.map((t) => t.updatedAt.getTime())));

export function toAntreanDTO(a: AntreanEntity): AntreanDTO {
  const pemanggil = a.riwayat[0]?.loket;
  return {
    id: a.id,
    kodebooking: a.kodebooking,
    nomor: nomorDatang(a),
    nomorPoli: nomorPoli(a),
    nomorFarmasi: nomorFarmasi(a),
    tanggal: kunciTanggal(a.tanggal),
    sumber: a.sumber as SumberAntrean,
    jenisPasien: a.jenisPasien as JenisPasien,
    caraBayar: a.caraBayar as CaraBayar,
    prioritas: a.prioritas,
    status: a.status as StatusAntrean,
    statusAt: a.statusAt.toISOString(),
    panggilanKe: a.panggilanKe,
    dipanggilAt: iso(a.dipanggilAt),
    dilewatiAt: iso(a.farmasiLewatAt),
    estimasiAt: iso(a.estimasiAt),
    alasanBatal: a.alasanBatal,
    pasien: a.pasien,
    poli: a.poli
      ? {
          id: a.poli.id,
          kode: a.poli.kode,
          kodeBpjs: a.poli.kodeBpjs,
          nama: a.poli.location.nama,
          locationId: a.poli.location.id,
        }
      : null,
    dokter: a.dokter ? { id: a.dokter.id, nama: namaTampilPegawai(a.dokter.pegawai) } : null,
    loket: a.loket ? { id: a.loket.id, nama: a.loket.nama, huruf: a.loket.huruf } : null,
    loketPemanggil: pemanggil ? { id: pemanggil.id, nama: pemanggil.nama } : null,
    kunjunganId: a.kunjungan?.id ?? null,
    tasks: a.tasks.map(toTaskDTO),
    version: a.version,
    createdAt: a.createdAt.toISOString(),
    updatedAt: terakhirDiubah(a).toISOString(),
  };
}
