// catatanDal — eklaim.catatan (C-S10). Tanpa aturan bisnis (kepemilikan, jenis, status ada di catatanService).

import { db } from "@/lib/db/prisma";

export interface CatatanBaru {
  klaimId: string;
  parentId?: string | null;
  jenis: "catatan" | "komentar";
  topik: string;
  isi: string;
  authorNama: string;
  authorUserId: string | null;
  authorPegawaiId: string | null;
  peran: string;
  status: "terbuka" | "selesai" | null;
}

/** Semua baris hidup satu klaim (induk + balasan), terlama dulu. */
export function listByKlaim(klaimId: string) {
  return db().catatan.findMany({ where: { klaimId, deletedAt: null }, orderBy: { createdAt: "asc" } });
}

export function findHidup(klaimId: string, id: string) {
  return db().catatan.findFirst({ where: { id, klaimId, deletedAt: null } });
}

export function create(data: CatatanBaru) {
  return db().catatan.create({ data });
}

export function ubahIsi(id: string, isi: string) {
  return db().catatan.update({ where: { id }, data: { isi, diubahAt: new Date() } });
}

export function ubahSematan(id: string, disematkan: boolean) {
  return db().catatan.update({ where: { id }, data: { disematkan } });
}

export function ubahStatus(id: string, status: "terbuka" | "selesai", oleh: string | null) {
  return db().catatan.update({
    where: { id },
    data: { status, selesaiOleh: status === "selesai" ? oleh : null, selesaiAt: status === "selesai" ? new Date() : null },
  });
}

/** Soft-delete induk beserta balasannya. */
export function softDelete(id: string) {
  const kini = new Date();
  return db().catatan.updateMany({ where: { OR: [{ id }, { parentId: id }], deletedAt: null }, data: { deletedAt: kini } });
}
