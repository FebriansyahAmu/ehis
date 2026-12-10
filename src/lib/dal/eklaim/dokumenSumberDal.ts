// dokumenSumberDal — baca dokumen episode klaim untuk berkas klaim (C-A26): SEP, resume medis, hasil lab &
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

/** SEP kunjungan utama klaim — semua isian cetak SEP + rujukan + data kunjungan/pasien pendukung. */
export function findSepCetak(kunjunganId: string) {
  return db().sEP.findUnique({
    where: { kunjunganId },
    select: {
      status: true,
      deletedAt: true,
      noSep: true,
      noKartu: true,
      tglSep: true,
      ppkPelayanan: true,
      jnsPelayanan: true,
      klsRawatHak: true,
      noMr: true,
      naikKelas: true,
      klsRawatNaik: true,
      pembiayaan: true,
      penanggungJawab: true,
      tujuanKunj: true,
      flagProcedure: true,
      kdPenunjang: true,
      assesmentPel: true,
      poliEksekutif: true,
      poliTujuan: true,
      diagAwal: true,
      lakaLantas: true,
      penjamin: true,
      noLp: true,
      tglKejadian: true,
      keteranganLaka: true,
      suplesi: true,
      noSepSuplesi: true,
      cob: true,
      katarak: true,
      skdpNoSurat: true,
      noTelp: true,
      catatan: true,
      rujukan: { select: { noRujukan: true, tglRujukan: true, ppkRujukan: true, diagnosaKode: true, diagnosaNama: true, poliTujuan: true } },
      kunjungan: { select: { poli: true, penjaminTipe: true, diagnosaMasuk: true, pasien: { select: { noRm: true, tanggalLahir: true } } } },
    },
  });
}
