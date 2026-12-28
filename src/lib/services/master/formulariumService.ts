import * as defaultDal from "@/lib/dal/master/formulariumDal";
import type { ObatTersediaQuery, ObatTersediaDTO } from "@/lib/schemas/master/obatTersedia";

type Dal = typeof defaultDal;

export function makeFormulariumService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  /**
   * Katalog obat ter-formularium untuk konsumsi KLINIS (Rekonsiliasi / Resep). Agregasi baris
   * edge → 1 DTO per obat dgn daftar ruanganKodes. ACTOR-LESS (read murni). Opsional difilter ruangan.
   */
  async function listObatTersedia(query: ObatTersediaQuery): Promise<ObatTersediaDTO[]> {
    const rows = await dal.listAssignedObat({ ruanganKode: query.ruanganKode });
    const byId = new Map<string, ObatTersediaDTO>();
    for (const r of rows) {
      const o = r.obat;
      const existing = byId.get(o.id);
      if (existing) {
        if (!existing.ruanganKodes.includes(r.location.kode)) existing.ruanganKodes.push(r.location.kode);
        continue;
      }
      const kfa = (o.kfa ?? null) as {
        zatAktif?: { kode?: string; display?: string }[];
        povKode?: string; povNama?: string; poaKode?: string; poaNama?: string;
      } | null;
      const bza = (kfa?.zatAktif ?? [])
        .filter((z) => z.kode)
        .map((z) => ({ kode: z.kode as string, display: z.display ?? "" }));
      byId.set(o.id, {
        id: o.id,
        kode: o.kode,
        namaGenerik: o.namaGenerik,
        namaDagang: o.namaDagang,
        bentuk: o.bentuk,
        kekuatan: o.kekuatan,
        satuanTerkecil: o.satuanTerkecil ?? null,
        kategori: o.kategori,
        golongan: o.golongan ?? null,
        isHAM: o.isHAM,
        efekSamping: o.efekSamping ?? null,
        hargaSatuan: o.hargaSatuan ?? null,
        bza,
        kfaProduk: kfa && (kfa.povKode || kfa.poaKode)
          ? { povKode: kfa.povKode, povNama: kfa.povNama, poaKode: kfa.poaKode, poaNama: kfa.poaNama }
          : null,
        ruanganKodes: [r.location.kode],
      });
    }
    return [...byId.values()];
  }

  return { listObatTersedia };
}

export const formulariumService = makeFormulariumService();
