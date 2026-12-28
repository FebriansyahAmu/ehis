import { db, type Tx } from "@/lib/db/prisma";

// ── Read klinis: obat ter-formularium (join FormulariumObat → Obat) ────────────
// Untuk endpoint /master/obat-tersedia (gate clinical.resep). Hanya obat AKTIF & non-deleted;
// opsional difilter ruangan (kode). Include obat (field ramping utk katalog FE) + kode ruangan
// → Service agregasi distinct per obat dgn daftar ruanganKodes.
export function listAssignedObat(params: { ruanganKode?: string }, tx?: Tx) {
  return db(tx).formulariumObat.findMany({
    where: {
      // Hanya kode "OBT-…" → tab Resep Pasien menampilkan OBAT saja, BUKAN BMHP (BHP-…).
      // Defensif: katalog Obat & BMHP memang tabel terpisah; filter ini mencegah bocor lintas katalog.
      obat: { deletedAt: null, status: "Aktif", kode: { startsWith: "OBT" } },
      ...(params.ruanganKode ? { location: { kode: params.ruanganKode } } : {}),
    },
    include: {
      obat: {
        select: {
          id: true, kode: true, namaGenerik: true, namaDagang: true,
          bentuk: true, kekuatan: true, satuanTerkecil: true,
          kategori: true, golongan: true, isHAM: true, hargaSatuan: true,
          efekSamping: true, kfa: true, // efek samping + pemetaan KFA (BZA zat aktif) utk konsumsi klinis/alergi
        },
      },
      location: { select: { kode: true } },
    },
    orderBy: [{ obat: { namaGenerik: "asc" } }],
  });
}
