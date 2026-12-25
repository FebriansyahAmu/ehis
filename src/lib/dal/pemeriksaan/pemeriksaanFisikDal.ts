// pemeriksaanFisikDal — Prisma murni medicalrecord.PemeriksaanFisik (append-only "latest wins").
// Tanpa aturan bisnis. Terima `tx?`. Blok orientasi/sistem = JSONB (di-set utuh oleh Service).
// Baca selalu menyertakan ringkas kunjungan (unit/no) → riwayat lintas kunjungan bisa diberi label.

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

type Json = Prisma.InputJsonValue;

export interface CreatePemeriksaanData {
  id?: string;
  kunjunganId: string;
  ku: string;
  kesadaran: string;
  gizi: string;
  orientasi: Json;
  catatanGeneralis: string | null;
  sistem: Json;
  temuanAbnormal: string[];
  temuanLain: string[];
  catatanUmum: string | null;
  waktuPemeriksaan: Date;
  dokterPemeriksa: string;
  dokterPegawaiId: string | null;
  perawat: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

const denganKunjungan = {
  kunjungan: { select: { id: true, unit: true, noKunjungan: true } },
} as const;

export type PemeriksaanEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;

/** Daftar pemeriksaan per kunjungan (terbaru dulu) — riwayat re-pemeriksaan. */
export function list(kunjunganId: string, tx?: Tx) {
  return db(tx).pemeriksaanFisik.findMany({
    where: { kunjunganId },
    orderBy: { createdAt: "desc" },
    include: denganKunjungan,
  });
}

/** Semua pemeriksaan milik pasien lintas kunjungan (terbaru dulu, dibatasi). */
export function listByPatient(patientId: string, take: number, tx?: Tx) {
  return db(tx).pemeriksaanFisik.findMany({
    where: { kunjungan: { patientId, deletedAt: null, status: { not: "Cancelled" } } },
    orderBy: { waktuPemeriksaan: "desc" },
    take,
    include: denganKunjungan,
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).pemeriksaanFisik.findUnique({ where: { id }, include: denganKunjungan });
}

export function create(data: CreatePemeriksaanData, tx?: Tx) {
  return db(tx).pemeriksaanFisik.create({ data, include: denganKunjungan });
}
