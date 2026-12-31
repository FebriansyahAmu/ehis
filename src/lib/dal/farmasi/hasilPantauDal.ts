import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

const ORDER_DIBACA = 20;
const ORDER_DIBACA_SEJAK = 200;
const SAH: Prisma.LabResultWhereInput = { OR: [{ validatedAt: { not: null } }, { order: { jenis: "POCT" } }] };

export function listHasilLab(patientId: string, sejak?: Date) {
  return db().labOrder.findMany({
    where: {
      deletedAt: null,
      dibatalkanAt: null,
      createdAt: sejak && { gte: sejak },
      kunjungan: { patientId, deletedAt: null },
      results: { some: SAH },
    },
    orderBy: { createdAt: "desc" },
    take: sejak ? ORDER_DIBACA_SEJAK : ORDER_DIBACA,
    select: {
      jenis: true,
      createdAt: true,
      diterimaAt: true,
      results: {
        where: SAH,
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { values: { where: { nilai: { not: null } }, select: { nama: true, satuan: true, nilai: true, kategori: true, labTestId: true } } },
      },
    },
  });
}

export async function spesimenTes(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const tes = await db().labTest.findMany({ where: { id: { in: ids } }, select: { id: true, spesimen: true } });
  return new Map(tes.map(({ id, spesimen }) => [id, spesimen ?? ""]));
}

export function vitalTerakhir(kunjunganIds: readonly string[]) {
  return db().observation.findFirst({
    where: { kunjunganId: { in: [...kunjunganIds] } },
    orderBy: [{ waktuObservasi: "desc" }, { createdAt: "desc" }],
    select: { tdSistolik: true, tdDiastolik: true, nadi: true, respirasi: true, suhu: true, spo2: true, waktuObservasi: true },
  });
}
