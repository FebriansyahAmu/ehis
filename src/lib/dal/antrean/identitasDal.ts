import { db } from "@/lib/db/prisma";

const pilih = {
  id: true,
  nama: true,
  tanggalLahir: true,
  dataLengkap: true,
  penjamin: { where: { deletedAt: null }, select: { tipe: true, isPrimer: true } },
} as const;

export type PenandaPasien = { noRm: string } | { nikHash: string } | { kartuHash: string };

export function findPasien(penanda: PenandaPasien) {
  const cocok =
    "kartuHash" in penanda ? { penjamin: { some: { nomorHash: penanda.kartuHash, deletedAt: null } } } : penanda;
  return db().pasien.findFirst({ where: { ...cocok, deletedAt: null, mergedIntoId: null }, select: pilih });
}

export type PasienAnjungan = NonNullable<Awaited<ReturnType<typeof findPasien>>>;

export function findPasienById(id: string): Promise<PasienAnjungan | null> {
  return db().pasien.findFirst({ where: { id, deletedAt: null }, select: pilih });
}

export function listSuratKontrol(pasienId: string, tanggal: string) {
  return db().jadwalKontrol.findMany({
    where: { tanggal, deletedAt: null, kunjungan: { patientId: pasienId } },
    orderBy: { createdAt: "desc" },
    select: { dokterId: true, poliKontrol: true, noReferensi: true },
  });
}
