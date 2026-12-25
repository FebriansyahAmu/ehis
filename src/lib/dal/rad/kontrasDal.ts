// kontrasDal — Prisma murni media kontras Radiologi: skrining (append-only), pemberian & reaksi (hapus lunak),
// plus bacaan lintas kunjungan pasien (alergi rekam medis, alergi pendaftaran, kreatinin). Terima `tx?`.

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

export type CreateSkriningData = Prisma.RadKontrasSkriningUncheckedCreateInput;
export type CreatePemberianData = Prisma.RadKontrasPemberianUncheckedCreateInput;
export type CreateReaksiData = Prisma.ReaksiKontrasUncheckedCreateInput;
export interface Penghapus { at: Date; oleh: string; alasan: string }

export const createSkrining = (data: CreateSkriningData, tx?: Tx) => db(tx).radKontrasSkrining.create({ data });
export const skriningTerakhir = (radOrderId: string, tx?: Tx) =>
  db(tx).radKontrasSkrining.findFirst({ where: { radOrderId }, orderBy: { createdAt: "desc" } });

export const findSkrining = (id: string, tx?: Tx) => db(tx).radKontrasSkrining.findUnique({ where: { id } });

export const createPemberian = (data: CreatePemberianData, tx?: Tx) => db(tx).radKontrasPemberian.create({ data });
export const listPemberian = (radOrderId: string, tx?: Tx) =>
  db(tx).radKontrasPemberian.findMany({ where: { radOrderId, deletedAt: null }, orderBy: { diberikanAt: "asc" } });
export const kirimanPemberian = (id: string, tx?: Tx) => db(tx).radKontrasPemberian.findUnique({ where: { id } });
export const findPemberian = (id: string, tx?: Tx) => db(tx).radKontrasPemberian.findFirst({ where: { id, deletedAt: null } });

/** Stempel hasil observasi. "TidakAdaReaksi" hanya bila belum diisi; "AdaReaksi" menimpa (reaksi lambat). */
export async function stampObservasi(id: string, hasil: "TidakAdaReaksi" | "AdaReaksi", at: Date, oleh: string, tx?: Tx) {
  const r = await db(tx).radKontrasPemberian.updateMany({
    where: { id, deletedAt: null, ...(hasil === "TidakAdaReaksi" && { observasiHasil: null }) },
    data: { observasiHasil: hasil, observasiAt: at, observasiOleh: oleh },
  });
  return r.count;
}
export const kosongkanObservasi = (id: string, tx?: Tx) =>
  db(tx).radKontrasPemberian.updateMany({ where: { id }, data: { observasiHasil: null, observasiAt: null, observasiOleh: null } });
export async function hapusPemberian(id: string, p: Penghapus, tx?: Tx) {
  const r = await db(tx).radKontrasPemberian.updateMany({
    where: { id, deletedAt: null }, data: { deletedAt: p.at, dihapusOleh: p.oleh, alasanHapus: p.alasan },
  });
  return r.count;
}

export const createReaksi = (data: CreateReaksiData, tx?: Tx) => db(tx).reaksiKontras.create({ data });
export const kirimanReaksi = (id: string, tx?: Tx) => db(tx).reaksiKontras.findUnique({ where: { id } });
export const findReaksi = (id: string, tx?: Tx) => db(tx).reaksiKontras.findFirst({ where: { id, deletedAt: null } });
export const listReaksiPasien = (pasienId: string, tx?: Tx) =>
  db(tx).reaksiKontras.findMany({ where: { pasienId, deletedAt: null }, orderBy: { createdAt: "desc" } });
export const countReaksiPemberian = (pemberianId: string, tx?: Tx) =>
  db(tx).reaksiKontras.count({ where: { pemberianId, deletedAt: null } });
export async function hapusReaksi(id: string, p: Penghapus, tx?: Tx) {
  const r = await db(tx).reaksiKontras.updateMany({
    where: { id, deletedAt: null }, data: { deletedAt: p.at, dihapusOleh: p.oleh, alasanHapus: p.alasan },
  });
  return r.count;
}

// ── Bacaan lintas kunjungan pasien ──

export const listAlergiPasien = (patientId: string, tx?: Tx) =>
  db(tx).asesmenAlergi.findMany({
    where: { deletedAt: null, kunjungan: { patientId, deletedAt: null } },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, allergen: true, reactions: true, severity: true, createdAt: true, kunjungan: { select: { unit: true } } },
  });
export const listAlergiAwal = (pasienId: string, tx?: Tx) =>
  db(tx).pasienAlergiAwal.findMany({ where: { pasienId }, orderBy: { createdAt: "desc" } });

/** Kreatinin serum (mg/dL) dari hasil Lab tervalidasi terbaru pasien, lintas kunjungan. */
export const kreatininTerakhir = (patientId: string, tx?: Tx) =>
  db(tx).labResultValue.findFirst({
    where: {
      nama: { contains: "kreatinin", mode: "insensitive" },
      NOT: { nama: { contains: "urin", mode: "insensitive" } },
      satuan: { equals: "mg/dL", mode: "insensitive" },
      nilai: { not: null },
      result: { validatedAt: { not: null }, order: { deletedAt: null, kunjungan: { patientId, deletedAt: null } } },
    },
    orderBy: { result: { validatedAt: "desc" } },
    select: { nilai: true, satuan: true, result: { select: { validatedAt: true } } },
  });

export type SkriningEntity = NonNullable<Awaited<ReturnType<typeof skriningTerakhir>>>;
export type PemberianEntity = NonNullable<Awaited<ReturnType<typeof findPemberian>>>;
export type ReaksiEntity = NonNullable<Awaited<ReturnType<typeof findReaksi>>>;
