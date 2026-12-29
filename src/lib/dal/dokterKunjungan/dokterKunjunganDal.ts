import { DOKTER_PROFESI } from "@/lib/dal/dokterDal";
import { db, type Tx } from "@/lib/db/prisma";

const DOKTER_AKTIF = { deletedAt: null, isActive: true, profesi: { in: [...DOKTER_PROFESI] } };

const NAMA = { id: true, namaLengkap: true, gelarDepan: true, gelarBelakang: true } as const;

export function listAktif(tx?: Tx) {
  return db(tx).pegawai.findMany({
    where: DOKTER_AKTIF,
    orderBy: { namaLengkap: "asc" },
    select: {
      ...NAMA,
      spesialistik: true,
      dokter: { select: { id: true } },
      penugasanRuangan: { select: { locationId: true } },
    },
  });
}

export function findDpjp(dokterId: string, tx?: Tx) {
  return db(tx).pegawai.findFirst({ where: { dokter: { id: dokterId } }, select: NAMA });
}

export function findAktif(pegawaiId: string, tx?: Tx) {
  return db(tx).pegawai.findFirst({
    where: { ...DOKTER_AKTIF, id: pegawaiId },
    select: { ...NAMA, spesialistik: true, dokter: { select: { spesialisKode: true } } },
  });
}
