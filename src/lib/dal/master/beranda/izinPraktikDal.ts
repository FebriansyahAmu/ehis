import { db } from "@/lib/db/prisma";

export function listDokterAktif() {
  return db().dokter.findMany({
    where: { deletedAt: null, statusPraktik: "Aktif", pegawai: { deletedAt: null, isActive: true } },
    select: {
      id: true,
      noSip: true,
      sipBerlakuHingga: true,
      spesialisKode: true,
      pegawai: { select: { gelarDepan: true, namaLengkap: true, gelarBelakang: true } },
    },
  });
}
