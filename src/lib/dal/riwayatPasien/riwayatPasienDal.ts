import { db } from "@/lib/db/prisma";

export function listNamaDokter(ids: string[]) {
  return db().dokter.findMany({
    where: { id: { in: ids } },
    select: { id: true, pegawai: { select: { gelarDepan: true, namaLengkap: true, gelarBelakang: true } } },
  });
}

export function listNamaRuangan(ids: string[]) {
  return db().location.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true } });
}
