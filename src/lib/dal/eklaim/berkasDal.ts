// berkasDal — eklaim.berkas + eklaim.berkas_isi (C-S09). Tanpa aturan bisnis; isi SUDAH terenkripsi di Service.
// Batas transaksi dibuka Service (FLOWS §7) — fungsi tulis menerima `tx`.

import { db, type Tx } from "@/lib/db/prisma";

export interface BerkasBaru {
  klaimId: string;
  jenis: string;
  sumber: "rme" | "eklaim" | "unggahan";
  namaFile: string;
  mime: string;
  ukuran: number;
  hashIsi: string;
  sumberHash: string | null;
  sumberRingkas: string | null;
  tteStatus: string | null;
  keterangan: string | null;
  dibuatOleh: string;
  dibuatOlehUserId: string | null;
}

export type IsiTarikan = Pick<BerkasBaru, "namaFile" | "mime" | "ukuran" | "hashIsi" | "sumberHash" | "sumberRingkas" | "tteStatus">;

/** Daftar berkas hidup (tanpa isi), terbaru dulu. */
export function listByKlaim(klaimId: string) {
  return db().berkas.findMany({ where: { klaimId, deletedAt: null }, orderBy: { createdAt: "desc" } });
}

export function findHidup(klaimId: string, id: string, tx?: Tx) {
  return db(tx).berkas.findFirst({ where: { id, klaimId, deletedAt: null } });
}

export function findIsi(berkasId: string) {
  return db().berkasIsi.findUnique({ where: { berkasId } });
}

/** Berkas tarikan (rme/eklaim) hidup untuk satu jenis — paling banyak satu (indeks unik parsial). */
export function findTarikan(klaimId: string, jenis: string, tx?: Tx) {
  return db(tx).berkas.findFirst({ where: { klaimId, jenis, deletedAt: null, sumber: { in: ["rme", "eklaim"] } } });
}

export async function create(data: BerkasBaru, isiEnc: Uint8Array, tx: Tx) {
  const b = await tx.berkas.create({ data });
  await tx.berkasIsi.create({ data: { berkasId: b.id, isiEnc: Buffer.from(isiEnc) } });
  return b;
}

/** Tarik ulang: isi & sidik diganti, versi naik, keterangan dipertahankan. */
export async function perbaruiTarikan(id: string, data: IsiTarikan & { diperbaruiOleh: string }, isiEnc: Uint8Array, tx: Tx) {
  const b = await tx.berkas.update({ where: { id }, data: { ...data, versi: { increment: 1 } } });
  const isi = Buffer.from(isiEnc);
  await tx.berkasIsi.upsert({ where: { berkasId: id }, create: { berkasId: id, isiEnc: isi }, update: { isiEnc: isi } });
  return b;
}

export function ubah(id: string, data: { keterangan?: string | null; jenis?: string; diperbaruiOleh: string }) {
  return db().berkas.update({ where: { id }, data });
}

/** Soft-delete metadata + buang isi (isi rekam medis tidak disimpan lebih lama dari perlunya). */
export async function hapus(id: string, oleh: string, tx: Tx) {
  await tx.berkas.update({ where: { id }, data: { deletedAt: new Date(), dihapusOleh: oleh } });
  await tx.berkasIsi.deleteMany({ where: { berkasId: id } });
}
