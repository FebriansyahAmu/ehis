import { urutanTarifKunjungan } from "@/lib/services/tarif/konteksTarif";
import { tarifTerpakai } from "@/lib/services/tarif/kunciTarif";
import * as defaultDal from "@/lib/dal/master/layananUnitDal";
import type { Actor } from "@/lib/auth/actor";
import type { TindakanTersediaQuery, TindakanTersediaDTO } from "@/lib/schemas/master/tindakanTersedia";

type Dal = typeof defaultDal;

export function makeLayananUnitService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function listTindakanTersedia({ ruanganKode, kunjunganId }: TindakanTersediaQuery, actor: Actor): Promise<TindakanTersediaDTO[]> {
    const tarif = await urutanTarifKunjungan(kunjunganId, "tindakan", actor);
    const rows = await dal.listAssignedTindakan({ ruanganKode, tarif });
    const byId = new Map<string, TindakanTersediaDTO>();
    for (const r of rows) {
      const t = r.tindakan;
      const existing = byId.get(t.id);
      if (existing) {
        if (!existing.ruanganKodes.includes(r.location.kode)) existing.ruanganKodes.push(r.location.kode);
        continue;
      }
      byId.set(t.id, {
        id: t.id,
        kode: t.kode,
        nama: t.nama,
        kategori: t.kategori,
        kompleksitas: t.kompleksitas ?? null,
        ruanganKodes: [r.location.kode],
        harga: tarifTerpakai(t.tarif, tarif)?.harga ?? null,
      });
    }
    return [...byId.values()];
  }

  return { listTindakanTersedia };
}

export const layananUnitService = makeLayananUnitService();
