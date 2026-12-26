import { db, type Tx } from "@/lib/db/prisma";

const NAMA = { id: true, namaLengkap: true, gelarDepan: true, gelarBelakang: true, profesi: true } as const;

const aktif = (profesi: readonly string[]) => ({ deletedAt: null, isActive: true, profesi: { in: [...profesi] } });

export function listAktif(profesi: readonly string[], tx?: Tx) {
  return db(tx).pegawai.findMany({
    where: aktif(profesi),
    orderBy: { namaLengkap: "asc" },
    select: {
      ...NAMA,
      user: { select: { pinDiaturAt: true } },
      penugasanRuangan: { select: { location: { select: { id: true, kode: true } } } },
    },
  });
}

export function findAktif(pegawaiId: string, profesi: readonly string[], tx?: Tx) {
  return db(tx).pegawai.findFirst({ where: { ...aktif(profesi), id: pegawaiId }, select: NAMA });
}
