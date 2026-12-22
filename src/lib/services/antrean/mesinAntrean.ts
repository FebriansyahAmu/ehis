import { randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { langkahkan, type AksiAntrean, type HasilLangkah } from "@/lib/antrean/aturan/alur";
import { dikenalBpjs, kirimAwal, siapDilaporkan, type KeadaanLapor } from "@/lib/antrean/aturan/kirim";
import { buatKodebooking } from "@/lib/antrean/aturan/kodebooking";
import { tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultAntreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity, BuatAntrean, PatchAntrean } from "@/lib/dal/antrean/antreanDal";
import * as defaultRiwayatDal from "@/lib/dal/antrean/riwayatDal";
import type { CatatRiwayat } from "@/lib/dal/antrean/riwayatDal";
import * as defaultSiaranDal from "@/lib/dal/antrean/siaranDal";
import * as defaultTaskDal from "@/lib/dal/antrean/taskDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import {
  STATUS_GUGUR,
  type JenisPasien,
  type StatusAntrean,
  type SumberAntrean,
} from "@/lib/schemas/antrean/nilai";
import type { Pelaku } from "./pelaku";

interface Catatan {
  loketId?: string;
  keterangan?: string;
  data?: Prisma.InputJsonValue;
}

export interface OpsiLangkah extends Catatan {
  patch?: PatchAntrean;
}

export type DataAmbilNomor = Omit<BuatAntrean, "kodebooking" | "tanggal"> & { tanggal: string };

interface Deps {
  clock?: Clock;
  antreanDal?: Pick<typeof defaultAntreanDal, "create" | "findById" | "ubah">;
  taskDal?: Pick<typeof defaultTaskDal, "create" | "lepasTertahan" | "lewati">;
  riwayatDal?: Pick<typeof defaultRiwayatDal, "create">;
  siaranDal?: Pick<typeof defaultSiaranDal, "siarkan">;
}

const keadaanLapor = (a: AntreanEntity, patch: PatchAntrean): KeadaanLapor => ({
  sumber: a.sumber as SumberAntrean,
  didaftarkanAt: a.didaftarkanAt,
  poliId: patch.poliId === undefined ? a.poliId : patch.poliId,
  dokterId: patch.dokterId === undefined ? a.dokterId : patch.dokterId,
  tasks: a.tasks,
});

export function makeMesinAntrean(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const antreanDal = deps.antreanDal ?? defaultAntreanDal;
  const taskDal = deps.taskDal ?? defaultTaskDal;
  const riwayatDal = deps.riwayatDal ?? defaultRiwayatDal;
  const siaranDal = deps.siaranDal ?? defaultSiaranDal;

  async function catatRiwayat(catatan: Omit<CatatRiwayat, "oleh" | "olehUserId" | "waktu">, pelaku: Pelaku, tx: Tx) {
    await riwayatDal.create(
      { ...catatan, oleh: pelaku.nama, olehUserId: pelaku.userId, waktu: clock.now() },
      tx,
    );
    await siaranDal.siarkan(tx);
  }

  async function catatTask(a: AntreanEntity, patch: PatchAntrean, hasil: HasilLangkah, kini: Date, tx: Tx) {
    const lapor = keadaanLapor(a, patch);
    const gugur = STATUS_GUGUR.includes(hasil.status);
    if (gugur && !dikenalBpjs(lapor)) await taskDal.lewati(a.id, tx);
    if (!gugur && siapDilaporkan(lapor) && a.tasks.some((t) => t.kirim === "tertahan")) {
      await taskDal.lepasTertahan(a.id, kini, tx);
    }
    if (hasil.tasks.length > 0) {
      const kirim = kirimAwal(lapor, gugur);
      await taskDal.create(hasil.tasks.map((t) => ({ antreanId: a.id, ...t, kirim, jadwalAt: kini })), tx);
    }
  }

  async function ambilNomor(data: DataAmbilNomor, pelaku: Pelaku, tx: Tx): Promise<AntreanEntity> {
    const antrean = await antreanDal.create(
      { ...data, tanggal: tanggalDb(data.tanggal), kodebooking: buatKodebooking(data.tanggal, randomInt) },
      tx,
    );
    await catatRiwayat({ antreanId: antrean.id, loketId: data.loketId, aksi: "ambilNomor" }, pelaku, tx);
    return antrean;
  }

  async function perbarui(
    a: AntreanEntity,
    aksi: AksiAntrean | "ubahPenjamin" | "tautkanPasien",
    patch: PatchAntrean,
    pelaku: Pelaku,
    tx: Tx,
    catatan: Catatan = {},
  ): Promise<void> {
    if (!(await antreanDal.ubah(a.id, a.version, patch, tx))) throw Errors.conflictVersion();
    await catatRiwayat({ antreanId: a.id, aksi, ...catatan }, pelaku, tx);
  }

  async function langkah(
    a: AntreanEntity,
    aksi: AksiAntrean,
    pelaku: Pelaku,
    tx: Tx,
    { patch: isian, ...catatan }: OpsiLangkah = {},
  ): Promise<AntreanEntity | null> {
    const kini = clock.now();
    const keadaan = {
      status: a.status as StatusAntrean,
      jenisPasien: a.jenisPasien as JenisPasien,
      panggilanKe: a.panggilanKe,
      tasks: a.tasks,
    };
    const hasil = langkahkan(keadaan, aksi, kini);
    if (!hasil) return null;

    const patch: PatchAntrean = {
      ...isian,
      status: hasil.status,
      statusAt: kini,
      panggilanKe: hasil.panggilanKe,
      ...(hasil.memanggil ? { dipanggilAt: kini } : {}),
    };
    await perbarui(a, aksi, patch, pelaku, tx, catatan);
    await catatTask(a, patch, hasil, kini, tx);
    const segar = await antreanDal.findById(a.id, tx);
    if (!segar) throw Errors.internal("Gagal memuat antrean sesudah diperbarui");
    return segar;
  }

  async function langkahWajib(
    a: AntreanEntity,
    aksi: AksiAntrean,
    pelaku: Pelaku,
    tx: Tx,
    opsi?: OpsiLangkah,
  ): Promise<AntreanEntity> {
    const hasil = await langkah(a, aksi, pelaku, tx, opsi);
    if (!hasil) throw Errors.forbiddenState(`Antrean berstatus ${a.status} tidak bisa diproses dengan aksi ini`);
    return hasil;
  }

  return { ambilNomor, perbarui, langkah, langkahWajib };
}

export type MesinAntrean = ReturnType<typeof makeMesinAntrean>;
export const mesinAntrean = makeMesinAntrean();
