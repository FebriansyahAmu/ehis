import { db } from "@/lib/db/prisma";

export function pasienOrder(labOrderId: string) {
  return db().labOrder.findFirst({
    where: { id: labOrderId, deletedAt: null },
    select: { createdAt: true, diterimaAt: true, kunjunganId: true, kunjungan: { select: { patientId: true } } },
  });
}

export function hasilPasien(patientId: string, labOrderId: string, maks: number) {
  return db().labOrder.findMany({
    where: {
      deletedAt: null,
      kunjungan: { patientId },
      OR: [{ id: labOrderId }, { results: { some: { validatedAt: { not: null } } } }],
    },
    orderBy: { createdAt: "desc" },
    take: maks,
    select: {
      id: true,
      createdAt: true,
      diterimaAt: true,
      kunjungan: { select: { noKunjungan: true } },
      results: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { validatedAt: true, values: { orderBy: { urutan: "asc" } } },
      },
    },
  });
}
