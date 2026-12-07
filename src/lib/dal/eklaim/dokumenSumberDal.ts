// dokumenSumberDal — baca dokumen klinis episode klaim untuk berkas klaim (C-A26): resume medis, hasil lab &
// radiologi tervalidasi, CPPT, triase. Read-only, tanpa aturan bisnis (pemilihan & penyusunan PDF di Service).

import { db } from "@/lib/db/prisma";

const kosong = <T>(): Promise<T[]> => Promise.resolve([]);

/** Resume medis semua revisi, terbaru dulu (latest-wins per kunjungan dipilih Service). */
export function listResume(ids: string[]) {
  if (ids.length === 0) return kosong<never>();
  return db().resumeMedik.findMany({ where: { kunjunganId: { in: ids } }, orderBy: { createdAt: "desc" } });
}

/** Order lab hidup + hasil terbaru (beserta nilai). */
export function listLab(ids: string[]) {
  if (ids.length === 0) return kosong<never>();
  return db().labOrder.findMany({
    where: { kunjunganId: { in: ids }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    include: {
      items: { orderBy: { createdAt: "asc" }, select: { namaTes: true } },
      results: { orderBy: { createdAt: "desc" }, take: 1, include: { values: { orderBy: { urutan: "asc" } } } },
    },
  });
}

/** Order radiologi hidup + ekspertise terbaru. */
export function listRad(ids: string[]) {
  if (ids.length === 0) return kosong<never>();
  return db().radOrder.findMany({
    where: { kunjunganId: { in: ids }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    include: {
      items: { orderBy: { createdAt: "asc" }, select: { nama: true, modalitas: true } },
      results: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
}

export function listCppt(ids: string[]) {
  if (ids.length === 0) return kosong<never>();
  return db().cppt.findMany({ where: { kunjunganId: { in: ids }, deletedAt: null }, orderBy: { waktuCatatan: "asc" } });
}

/** Triase semua revisi, terbaru dulu. */
export function listTriase(ids: string[]) {
  if (ids.length === 0) return kosong<never>();
  return db().triase.findMany({ where: { kunjunganId: { in: ids } }, orderBy: { createdAt: "desc" } });
}
