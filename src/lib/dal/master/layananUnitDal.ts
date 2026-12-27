import { tarifPilihan, type PilihanTarif } from "@/lib/dal/tarif/hargaLayananDal";
import { db, type Tx } from "@/lib/db/prisma";

// ── Read klinis: tindakan ter-assign (join LayananUnit → Tindakan) ─────────────
// Untuk endpoint /master/tindakan-tersedia (gate clinical.tindakan). Hanya tindakan AKTIF &
// non-deleted; opsional difilter ruangan (kode). Include tindakan (field ramping) + kode
// ruangan → Service agregasi distinct per tindakan dgn daftar ruanganKodes.
export function listAssignedTindakan(
  params: { ruanganKode?: string; tarif: PilihanTarif },
  tx?: Tx,
) {
  return db(tx).layananUnit.findMany({
    where: {
      tindakan: { deletedAt: null, active: true },
      ...(params.ruanganKode ? { location: { kode: params.ruanganKode } } : {}),
    },
    include: {
      tindakan: {
        select: {
          id: true, kode: true, nama: true, kategori: true, kompleksitas: true,
          tarif: tarifPilihan(params.tarif),
        },
      },
      location: { select: { kode: true } },
    },
    orderBy: [{ tindakan: { nama: "asc" } }],
  });
}
