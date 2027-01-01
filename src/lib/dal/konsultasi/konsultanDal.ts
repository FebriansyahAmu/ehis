import { DOKTER_PROFESI } from "@/lib/dal/dokterDal";
import { db } from "@/lib/db/prisma";

const IZIN_MENJAWAB = "clinical.konsultasi:update";

export function listPenjawab() {
  return db().pegawai.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      profesi: { in: [...DOKTER_PROFESI] },
      user: {
        status: "Active",
        deletedAt: null,
        roles: { some: { role: { isActive: true, permissions: { some: { permission: { kode: IZIN_MENJAWAB } } } } } },
      },
    },
    orderBy: { namaLengkap: "asc" },
    select: {
      id: true, namaLengkap: true, gelarDepan: true, gelarBelakang: true, spesialistik: true, dokter: { select: { spesialisKode: true } },
    },
  });
}
