import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

const pilih = {
  id: true,
  nama: true,
  tanggalLahir: true,
  dataLengkap: true,
  penjamin: { where: { deletedAt: null }, select: { tipe: true, isPrimer: true } },
} as const;

export type PenandaPasien = { noRm: string } | { nikHash: string } | { kartuHash: string };

export const cocokPenanda = (penanda: PenandaPasien): Prisma.PasienWhereInput => ({
  ...("kartuHash" in penanda ? { penjamin: { some: { nomorHash: penanda.kartuHash, deletedAt: null } } } : penanda),
  deletedAt: null,
  mergedIntoId: null,
});

export function findPasien(penanda: PenandaPasien) {
  return db().pasien.findFirst({ where: cocokPenanda(penanda), select: pilih });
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
