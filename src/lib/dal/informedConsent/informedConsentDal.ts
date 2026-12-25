// informedConsentDal — Prisma murni medicalrecord.InformedConsent (per-item). Read filter
// deletedAt: null. Tanpa aturan bisnis. Terima `tx?`. Selaras tindakanMedisDal.
// list OMIT signatureData + ttdLain (PNG base64 → row bloat); findById penuh (guard/detail/print).

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

export interface CreateInformedConsentData {
  id?: string;
  kunjunganId: string;
  noFormulir: string;
  tindakanId?: string | null;
  tindakanNama: string;
  tindakanKategori?: string | null;
  tujuan?: string | null;
  manfaat?: string | null;
  risiko: string[];
  risikoLain?: string | null;
  alternatif?: string | null;
  konsekuensiTolak?: string | null;
  pertanyaanPasien?: string | null;
  keputusan: string;
  alasanTolak?: string | null;
  penandaHubungan: string;
  penandaNama: string;
  saksi1?: string | null;
  saksi2?: string | null;
  namaDokter: string;
  dokterPegawaiId: string;
  pemberiPegawaiId: string | null;
  sidikIsi: string;
  signatureMethod?: string | null;
  signatureData?: string | null;
  signedAt?: Date | null;
  informasi?: Prisma.InputJsonValue;
  penandaDetail?: Prisma.InputJsonValue;
  pemberiInformasi?: string | null;
  penerjemah?: Prisma.InputJsonValue;
  ttdLain?: Prisma.InputJsonValue;
  waktuPersetujuan: Date;
  petugas: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type InformedConsentEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;

const OMIT_BERAT = { signatureData: true, ttdLain: true } as const;

export function list(kunjunganId: string, tx?: Tx) {
  return db(tx).informedConsent.findMany({
    where: { kunjunganId, deletedAt: null },
    omit: OMIT_BERAT,
    orderBy: { createdAt: "desc" },
  });
}

export function findRingkas(id: string, tx?: Tx) {
  return db(tx).informedConsent.findUnique({ where: { id }, omit: OMIT_BERAT });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).informedConsent.findUnique({ where: { id } });
}

export function create(data: CreateInformedConsentData, tx?: Tx) {
  return db(tx).informedConsent.create({ data, omit: OMIT_BERAT });
}

export async function softDelete(id: string, tx?: Tx) {
  const r = await db(tx).informedConsent.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}

/** No. formulir — scope "IC-<YYMM>", seq atomik (upsert increment). */
export async function nextSeq(scope: string, tx?: Tx): Promise<number> {
  const r = await db(tx).informedConsentCounter.upsert({
    where: { scope },
    create: { scope, seq: 1 },
    update: { seq: { increment: 1 } },
  });
  return r.seq;
}
