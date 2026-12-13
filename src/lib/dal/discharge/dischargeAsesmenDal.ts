// dischargeAsesmenDal — Prisma murni medicalrecord.DischargeAsesmen (append-only "latest wins"
// per kunjungan). Tanpa aturan bisnis. Terima `tx?`. Selaras intakeOutputDal (target latest-wins).

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

export interface CreateDischargeAsesmenData {
  kunjunganId: string;
  tanggalRencanaKrs: string;
  kondisiPulang: string;
  caregiverNama: string;
  caregiverHubungan: string;
  caregiverKemampuan: string;
  kebutuhanHomecare: boolean;
  jenisHomecare: string[];
  kebutuhanAlatBantu: boolean;
  alatBantu: string[];
  dukunganKeluarga: string;
  kepatuhanObatSebelumnya: string;
  riwayatReadmisi: string;
  skrining: Prisma.InputJsonValue;
  tujuanPulang: string;
  transportasi: string;
  preferensi: string;
  layananLanjutan: string[];
  kesiapanBelajar: Prisma.InputJsonValue;
  lace: Prisma.InputJsonValue;
  catatan: string;
  pencatat: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type DischargeAsesmenEntity = NonNullable<Awaited<ReturnType<typeof latest>>>;

/** Revisi terkini (latest-wins) per kunjungan. */
export function latest(kunjunganId: string, tx?: Tx) {
  return db(tx).dischargeAsesmen.findFirst({
    where: { kunjunganId },
    orderBy: { createdAt: "desc" },
  });
}

/** Instan revisi PERTAMA (null = belum pernah) — dasar kepatuhan skrining 24 jam. */
export async function pertamaAt(kunjunganId: string, tx?: Tx): Promise<Date | null> {
  const row = await db(tx).dischargeAsesmen.findFirst({
    where: { kunjunganId },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  return row?.createdAt ?? null;
}

export function create(data: CreateDischargeAsesmenData, tx?: Tx) {
  return db(tx).dischargeAsesmen.create({ data });
}
