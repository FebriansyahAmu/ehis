import { db, type Tx } from "@/lib/db/prisma";

const kunjunganPasien = (patientId: string) => ({ patientId, deletedAt: null, status: { not: "Cancelled" as const } });

export function listAlergi(patientId: string, tx?: Tx) {
  return db(tx).asesmenAlergi.findMany({
    where: { deletedAt: null, kunjungan: kunjunganPasien(patientId) },
    orderBy: { createdAt: "desc" },
    select: { category: true, allergen: true, reactions: true, severity: true, status: true, bzaKode: true, zatAktif: true },
  });
}

export function listAlergiPendaftaran(patientId: string, tx?: Tx) {
  return db(tx).pasienAlergiAwal.findMany({
    where: { pasienId: patientId },
    orderBy: { createdAt: "desc" },
    select: { nama: true, reaksi: true, tingkat: true },
  });
}

export async function pernahDinyatakanTanpaAlergi(patientId: string, tx?: Tx): Promise<boolean> {
  const baris = await db(tx).asesmenAlergiNka.findFirst({
    where: { nka: true, kunjungan: kunjunganPasien(patientId) },
    select: { kunjunganId: true },
  });
  return baris !== null;
}
