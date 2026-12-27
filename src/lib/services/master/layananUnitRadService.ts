import { urutanTarifKunjungan } from "@/lib/services/tarif/konteksTarif";
import { tarifTerpakai } from "@/lib/services/tarif/kunciTarif";
import * as defaultDal from "@/lib/dal/master/layananUnitRadDal";
import type { Actor } from "@/lib/auth/actor";
import type { RadCatalogTersediaQuery, RadCatalogTersediaDTO } from "@/lib/schemas/master/radCatalogTersedia";
import type { RadModalitasDTO, RadRegionDTO, RadKategoriDTO } from "@/lib/schemas/master/radCatalog";

type Dal = typeof defaultDal;

// ── Format blok JSONB → ramah-tampil (selaras helper FE lama OrderRadTab) ──────
/** TAT rutin (menit) → string human-readable (mis. "30 mnt", "1 jam", "1–2 jam"). */
function formatTAT(menit: number | undefined): string | null {
  if (!menit || menit <= 0) return null;
  if (menit < 60) return `${menit} mnt`;
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return sisa === 0 ? `${jam} jam` : `${jam}–${jam + 1} jam`;
}

/** Ringkas persiapan pasien (puasa + premedikasi + instruksi) → 1 kalimat, atau null. */
function summarizePersiapan(p: { puasaJam?: number; premedikasi?: string; instruksiPasien?: string } | null): string | null {
  if (!p) return null;
  const parts: string[] = [];
  if (p.puasaJam) parts.push(`Puasa ${p.puasaJam} jam`);
  if (p.premedikasi) parts.push(p.premedikasi);
  if (p.instruksiPasien) parts.push(p.instruksiPasien);
  return parts.length > 0 ? parts.join(", ") : null;
}

type TatJson = { cito?: number; semiCito?: number; rutin?: number };
type PersiapanJson = { puasaJam?: number; premedikasi?: string; instruksiPasien?: string };

export function makeLayananUnitRadService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function listRadCatalogTersedia({ ruanganKode, kunjunganId }: RadCatalogTersediaQuery, actor: Actor): Promise<RadCatalogTersediaDTO[]> {
    const tarif = await urutanTarifKunjungan(kunjunganId, "penunjang", actor);
    const rows = await dal.listAssignedRadCatalog({ ruanganKode, tarif });
    const byId = new Map<string, RadCatalogTersediaDTO>();
    for (const r of rows) {
      const c = r.radCatalog;
      const existing = byId.get(c.id);
      if (existing) {
        if (!existing.ruanganKodes.includes(r.location.kode)) existing.ruanganKodes.push(r.location.kode);
        continue;
      }
      const tat = (c.tatTarget ?? null) as TatJson | null;
      const persiapan = (c.persiapan ?? null) as PersiapanJson | null;
      byId.set(c.id, {
        id: c.id,
        kode: c.kode,
        nama: c.nama,
        modalitas: c.modalitas as RadModalitasDTO,
        modalitasSubtype: c.modalitasSubtype ?? null,
        region: c.region as RadRegionDTO,
        kategori: c.kategori as RadKategoriDTO,
        waktuTunggu: formatTAT(tat?.rutin),
        persiapan: summarizePersiapan(persiapan),
        ruanganKodes: [r.location.kode],
        harga: tarifTerpakai(c.tarif, tarif)?.harga ?? null,
      });
    }
    return [...byId.values()];
  }

  return { listRadCatalogTersedia };
}

export const layananUnitRadService = makeLayananUnitRadService();
