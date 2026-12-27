import { tarifPilihan, type PilihanTarif } from "@/lib/dal/tarif/hargaLayananDal";
import { db, type Tx } from "@/lib/db/prisma";

// ── Read klinis: pemeriksaan rad ter-assign (join LayananUnitRad → RadCatalog) ─
// Untuk endpoint /master/rad-catalog-tersedia (gate clinical.tindakan). Hanya pemeriksaan AKTIF &
// non-deleted yang ter-assign ke ruangan RADIOLOGI (location_type=Radiologi) — "unit tujuan order rad".
export function listAssignedRadCatalog(
  params: { ruanganKode?: string; tarif: PilihanTarif },
  tx?: Tx,
) {
  return db(tx).layananUnitRad.findMany({
    where: {
      radCatalog: { deletedAt: null, status: "Aktif" },
      location: {
        deletedAt: null,
        locationType: "Radiologi",
        ...(params.ruanganKode ? { kode: params.ruanganKode } : {}),
      },
    },
    include: {
      radCatalog: {
        select: {
          id: true, kode: true, nama: true, modalitas: true, modalitasSubtype: true,
          region: true, kategori: true, tatTarget: true, persiapan: true,
          tarif: tarifPilihan(params.tarif),
        },
      },
      location: { select: { kode: true } },
    },
    orderBy: [{ radCatalog: { nama: "asc" } }],
  });
}
