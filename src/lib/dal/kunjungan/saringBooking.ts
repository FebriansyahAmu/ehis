import { Prisma } from "@/generated/prisma/client";

const BUKAN_BOOKING: Prisma.KunjunganWhereInput[] = [
  { antreanKodebooking: null },
  { antrean: { status: { not: "Booked" } } },
];

export const SUDAH_HADIR: Prisma.KunjunganWhereInput = { OR: BUKAN_BOOKING };

export const SUDAH_HADIR_SQL = Prisma.sql`(k.antrean_kodebooking IS NULL OR EXISTS (
  SELECT 1 FROM antrean.antrean a WHERE a.kodebooking = k.antrean_kodebooking AND a.status <> 'Booked'
))`;

export const hadirAtauBookingSejak = (sejak: Date): Prisma.KunjunganWhereInput => ({
  OR: [...BUKAN_BOOKING, { waktuKunjungan: { gte: sejak } }],
});
