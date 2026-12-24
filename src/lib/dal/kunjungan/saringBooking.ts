import type { Prisma } from "@/generated/prisma/client";

const BUKAN_BOOKING: Prisma.KunjunganWhereInput[] = [
  { antreanKodebooking: null },
  { antrean: { status: { not: "Booked" } } },
];

export const SUDAH_HADIR: Prisma.KunjunganWhereInput = { OR: BUKAN_BOOKING };

export const hadirAtauBookingSejak = (sejak: Date): Prisma.KunjunganWhereInput => ({
  OR: [...BUKAN_BOOKING, { waktuKunjungan: { gte: sejak } }],
});
