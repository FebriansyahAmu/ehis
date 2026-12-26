import { db, type Tx } from "@/lib/db/prisma";

const BUKAN_SERUM = ["urin", "klirens", "clearance", "bersihan", "rasio", "ratio"];
const HASIL_DIBACA = 10;

export async function findPasien(kunjunganId: string, tx?: Tx) {
  const kunjungan = await db(tx).kunjungan.findFirst({
    where: { id: kunjunganId, deletedAt: null },
    select: { patientId: true, pasien: { select: { tanggalLahir: true, gender: true } } },
  });
  return kunjungan && { patientId: kunjungan.patientId, ...kunjungan.pasien };
}

export function listKreatinin(patientId: string, tx?: Tx) {
  return db(tx).labResultValue.findMany({
    where: {
      OR: ["kreatinin", "creatinin"].map((nama) => ({ nama: { contains: nama, mode: "insensitive" as const } })),
      NOT: BUKAN_SERUM.map((nama) => ({ nama: { contains: nama, mode: "insensitive" as const } })),
      nilai: { not: null },
      result: { validatedAt: { not: null }, order: { deletedAt: null, kunjungan: { patientId, deletedAt: null } } },
    },
    orderBy: { result: { validatedAt: "desc" } },
    take: HASIL_DIBACA,
    select: { nilai: true, satuan: true, result: { select: { validatedAt: true } } },
  });
}
