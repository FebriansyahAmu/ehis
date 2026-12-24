import { randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { langkahkan, type AksiAntrean, type HasilLangkah } from "@/lib/antrean/aturan/alur";
import { kirimAwal } from "@/lib/antrean/aturan/kirim";
import { buatKodebooking } from "@/lib/antrean/aturan/kodebooking";
import { tanggalDb, waktuLayanan } from "@/lib/antrean/aturan/tanggal";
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
  type CaraBayar,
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
  waktu?: Date;
}

type AksiTanpaLangkah = "jadwalkan" | "ubahPenjamin" | "tautkanPasien" | "ambilNomorFarmasi";

export type DataAmbilNomor = Omit<BuatAntrean, "kodebooking" | "tanggal"> & { tanggal: string };

interface Deps {
  clock?: Clock;
  antreanDal?: Pick<typeof defaultAntreanDal, "create" | "findById" | "ubah">;
  taskDal?: Pick<typeof defaultTaskDal, "create" | "lepasTertahan" | "lewati">;
  riwayatDal?: Pick<typeof defaultRiwayatDal, "create">;
  siaranDal?: Pick<typeof defaultSiaranDal, "siarkan">;
}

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

  async function muat(id: string, tx: Tx): Promise<AntreanEntity> {
    const antrean = await antreanDal.findById(id, tx);
    if (!antrean) throw Errors.internal("Gagal memuat antrean sesudah diperbarui");
    return antrean;
  }

  async function catatTask(a: AntreanEntity, hasil: HasilLangkah, kini: Date, tx: Tx): Promise<boolean> {
    const lapor = { ...a, sumber: a.sumber as SumberAntrean, caraBayar: a.caraBayar as CaraBayar };
    const kirim = kirimAwal(lapor, STATUS_GUGUR.includes(hasil.status));
    const adaTertahan = a.tasks.some((t) => t.kirim === "tertahan");
    if (kirim === "dilewati") await taskDal.lewati(a.id, tx);
    if (kirim === "menunggu" && adaTertahan) await taskDal.lepasTertahan(a.id, kini, tx);
    if (hasil.tasks.length > 0) {
      await taskDal.create(hasil.tasks.map((t) => ({ antreanId: a.id, ...t, kirim, jadwalAt: kini })), tx);
    }
    return hasil.tasks.length > 0 || adaTertahan || kirim === "dilewati";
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
    aksi: AksiAntrean | AksiTanpaLangkah,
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
    { patch: isian, waktu, ...catatan }: OpsiLangkah = {},
  ): Promise<AntreanEntity | null> {
    const kini = clock.now();
    const terjadi = waktu && waktu < kini ? waktu : kini;
    const keadaan = {
      status: a.status as StatusAntrean,
      jenisPasien: a.jenisPasien as JenisPasien,
      panggilanKe: a.panggilanKe,
      tasks: a.tasks,
    };
    const hasil = langkahkan(keadaan, aksi, waktuLayanan(a.tanggal, terjadi));
    if (!hasil) return null;

    const patch: PatchAntrean = {
      ...isian,
      status: hasil.status,
      statusAt: kini,
      panggilanKe: hasil.panggilanKe,
      ...(hasil.melewati ? { farmasiLewatAt: kini } : {}),
      ...(hasil.memanggil ? { dipanggilAt: kini, farmasiLewatAt: null } : {}),
    };
    await perbarui(a, aksi, patch, pelaku, tx, catatan);
    const diperbarui = await muat(a.id, tx);
    const taskBerubah = await catatTask(diperbarui, hasil, kini, tx);
    return taskBerubah ? muat(a.id, tx) : diperbarui;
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
