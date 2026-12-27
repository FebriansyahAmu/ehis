import { tarifPilihan, type PilihanTarif } from "@/lib/dal/tarif/hargaLayananDal";
import { db, type Tx } from "@/lib/db/prisma";

// ── Read klinis: tes lab ter-assign (join LayananUnitLab → LabTest) ────────────
// Untuk endpoint /master/lab-test-tersedia (gate clinical.tindakan). Hanya tes AKTIF & non-deleted
// yang ter-assign ke ruangan LABORATORIUM (location_type=Laboratorium) — "unit tujuan order lab".
export function listAssignedLabTest(
  params: { ruanganKode?: string; tarif: PilihanTarif },
  tx?: Tx,
) {
  return db(tx).layananUnitLab.findMany({
    where: {
      labTest: { deletedAt: null, active: true },
      location: {
        deletedAt: null,
        locationType: "Laboratorium",
        ...(params.ruanganKode ? { kode: params.ruanganKode } : {}),
      },
    },
    include: {
      labTest: {
        select: {
          id: true, kode: true, nama: true, kategori: true, waktuTunggu: true,
          tarif: tarifPilihan(params.tarif),
        },
      },
      location: { select: { kode: true } },
    },
    orderBy: [{ labTest: { nama: "asc" } }],
  });
}
