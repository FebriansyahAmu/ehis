import { db, type Tx } from "@/lib/db/prisma";

const NAMA = { id: true, namaGenerik: true, namaDagang: true, kekuatan: true } as const;

export function listAcuan(kode: string[], tx?: Tx) {
  return db(tx).obat.findMany({
    where: { kode: { in: kode }, deletedAt: null },
    select: {
      ...NAMA,
      kode: true,
      kategori: true,
      golongan: true,
      satuanTerkecil: true,
      isFormularium: true,
      isLASA: true,
      lasaPairIds: true,
      dosisGinjal: true,
      kfa: true,
    },
  });
}

export function listMirip(obatIds: string[], pasanganIds: string[], tx?: Tx) {
  return db(tx).obat.findMany({
    where: { deletedAt: null, OR: [{ id: { in: pasanganIds } }, { lasaPairIds: { hasSome: obatIds } }] },
    select: { ...NAMA, lasaPairIds: true },
  });
}
