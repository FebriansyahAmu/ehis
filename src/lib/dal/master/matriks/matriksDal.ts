import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { JenisBaris } from "@/lib/master/matriks/jenis";

export interface Tautan {
  barisId: string;
  ruanganId: string;
}

const HIDUP = { deletedAt: null, active: true } as const;
const BERSTATUS_AKTIF = { deletedAt: null, status: "Aktif" } as const;
const RUANGAN = { select: { locationId: true } } as const;

export const listUnit = (tx?: Tx) =>
  db(tx).organization.findMany({
    where: { deletedAt: null },
    select: { id: true, nama: true, parentId: true, isRoot: true },
  });

export const listRuangan = (tx?: Tx) =>
  db(tx).location.findMany({
    where: HIDUP,
    select: { id: true, kode: true, nama: true, locationType: true, organizationId: true },
  });

export const listTindakan = (tx?: Tx) =>
  db(tx).tindakan.findMany({
    where: HIDUP,
    select: { id: true, kode: true, nama: true, kategori: true, kompleksitas: true, layanan: RUANGAN },
    orderBy: { nama: "asc" },
  });

export const listLab = (tx?: Tx) =>
  db(tx).labTest.findMany({
    where: HIDUP,
    select: { id: true, kode: true, nama: true, kategori: true, layananUnits: RUANGAN },
    orderBy: { nama: "asc" },
  });

export const listRadiologi = (tx?: Tx) =>
  db(tx).radCatalog.findMany({
    where: BERSTATUS_AKTIF,
    select: { id: true, kode: true, nama: true, modalitas: true, layananUnits: RUANGAN },
    orderBy: { nama: "asc" },
  });

export const listObat = (tx?: Tx) =>
  db(tx).obat.findMany({
    where: BERSTATUS_AKTIF,
    select: {
      id: true, kode: true, namaGenerik: true, namaDagang: true, kategori: true, bentuk: true, kekuatan: true,
      golongan: true, isHAM: true, isLASA: true, isColdChain: true, isFormularium: true, formularium: RUANGAN,
    },
    orderBy: [{ namaGenerik: "asc" }, { namaDagang: "asc" }],
  });

export const listBmhp = (tx?: Tx) =>
  db(tx).bmhp.findMany({
    where: BERSTATUS_AKTIF,
    select: { id: true, kode: true, nama: true, merek: true, kategori: true, ukuran: true, satuan: true, isSteril: true, isImplan: true, formularium: RUANGAN },
    orderBy: { nama: "asc" },
  });

export const listTipeRuangan = (ids: string[], tx?: Tx) =>
  db(tx).location.findMany({ where: { ...HIDUP, id: { in: ids } }, select: { id: true, nama: true, locationType: true } });

const HITUNG: Record<JenisBaris, (ids: string[], tx?: Tx) => Promise<number>> = {
  tindakan: (ids, tx) => db(tx).tindakan.count({ where: { ...HIDUP, id: { in: ids } } }),
  lab: (ids, tx) => db(tx).labTest.count({ where: { ...HIDUP, id: { in: ids } } }),
  rad: (ids, tx) => db(tx).radCatalog.count({ where: { ...BERSTATUS_AKTIF, id: { in: ids } } }),
  obat: (ids, tx) => db(tx).obat.count({ where: { ...BERSTATUS_AKTIF, id: { in: ids } } }),
  bmhp: (ids, tx) => db(tx).bmhp.count({ where: { ...BERSTATUS_AKTIF, id: { in: ids } } }),
};

export const hitungBaris = (jenis: JenisBaris, ids: string[], tx?: Tx) => HITUNG[jenis](ids, tx);

const TAMBAH: Record<JenisBaris, (tautan: Tautan[], tx?: Tx) => Promise<Tautan[]>> = {
  tindakan: async (tautan, tx) => {
    const baru = await db(tx).layananUnit.createManyAndReturn({
      data: tautan.map(({ barisId, ruanganId }) => ({ tindakanId: barisId, locationId: ruanganId })),
      skipDuplicates: true,
      select: { tindakanId: true, locationId: true },
    });
    return baru.map(({ tindakanId, locationId }) => ({ barisId: tindakanId, ruanganId: locationId }));
  },
  lab: async (tautan, tx) => {
    const baru = await db(tx).layananUnitLab.createManyAndReturn({
      data: tautan.map(({ barisId, ruanganId }) => ({ labTestId: barisId, locationId: ruanganId })),
      skipDuplicates: true,
      select: { labTestId: true, locationId: true },
    });
    return baru.map(({ labTestId, locationId }) => ({ barisId: labTestId, ruanganId: locationId }));
  },
  rad: async (tautan, tx) => {
    const baru = await db(tx).layananUnitRad.createManyAndReturn({
      data: tautan.map(({ barisId, ruanganId }) => ({ radCatalogId: barisId, locationId: ruanganId })),
      skipDuplicates: true,
      select: { radCatalogId: true, locationId: true },
    });
    return baru.map(({ radCatalogId, locationId }) => ({ barisId: radCatalogId, ruanganId: locationId }));
  },
  obat: async (tautan, tx) => {
    const baru = await db(tx).formulariumObat.createManyAndReturn({
      data: tautan.map(({ barisId, ruanganId }) => ({ obatId: barisId, locationId: ruanganId })),
      skipDuplicates: true,
      select: { obatId: true, locationId: true },
    });
    return baru.map(({ obatId, locationId }) => ({ barisId: obatId, ruanganId: locationId }));
  },
  bmhp: async (tautan, tx) => {
    const baru = await db(tx).formulariumBmhp.createManyAndReturn({
      data: tautan.map(({ barisId, ruanganId }) => ({ bmhpId: barisId, locationId: ruanganId })),
      skipDuplicates: true,
      select: { bmhpId: true, locationId: true },
    });
    return baru.map(({ bmhpId, locationId }) => ({ barisId: bmhpId, ruanganId: locationId }));
  },
};

export const tambahTautan = (jenis: JenisBaris, tautan: Tautan[], tx?: Tx): Promise<Tautan[]> => TAMBAH[jenis](tautan, tx);

const TABEL: Record<JenisBaris, { nama: Prisma.Sql; kolom: Prisma.Sql }> = {
  tindakan: { nama: Prisma.sql`master.layanan_unit`, kolom: Prisma.sql`tindakan_id` },
  lab: { nama: Prisma.sql`master.layanan_unit_lab`, kolom: Prisma.sql`lab_test_id` },
  rad: { nama: Prisma.sql`master.layanan_unit_rad`, kolom: Prisma.sql`rad_catalog_id` },
  obat: { nama: Prisma.sql`master.formularium_obat`, kolom: Prisma.sql`obat_id` },
  bmhp: { nama: Prisma.sql`master.formularium_bmhp`, kolom: Prisma.sql`bmhp_id` },
};

export function hapusTautan(jenis: JenisBaris, tautan: Tautan[], tx?: Tx): Promise<Tautan[]> {
  const { nama, kolom } = TABEL[jenis];
  return db(tx).$queryRaw<Tautan[]>`
    DELETE FROM ${nama} AS t
    USING unnest(${tautan.map((x) => x.barisId)}::uuid[], ${tautan.map((x) => x.ruanganId)}::uuid[]) AS p(baris, ruangan)
    WHERE t.${kolom} = p.baris AND t.location_id = p.ruangan
    RETURNING t.${kolom} AS "barisId", t.location_id AS "ruanganId"`;
}
