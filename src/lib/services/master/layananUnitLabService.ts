import { urutanTarifKunjungan } from "@/lib/services/tarif/konteksTarif";
import { tarifTerpakai } from "@/lib/services/tarif/kunciTarif";
import * as defaultDal from "@/lib/dal/master/layananUnitLabDal";
import type { Actor } from "@/lib/auth/actor";
import type { LabTestTersediaQuery, LabTestTersediaDTO } from "@/lib/schemas/master/labTestTersedia";
import type { LabKategoriDTO } from "@/lib/schemas/master/labTest";

type Dal = typeof defaultDal;

export function makeLayananUnitLabService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function listLabTestTersedia({ ruanganKode, kunjunganId }: LabTestTersediaQuery, actor: Actor): Promise<LabTestTersediaDTO[]> {
    const tarif = await urutanTarifKunjungan(kunjunganId, "penunjang", actor);
    const rows = await dal.listAssignedLabTest({ ruanganKode, tarif });
    const byId = new Map<string, LabTestTersediaDTO>();
    for (const r of rows) {
      const t = r.labTest;
      const existing = byId.get(t.id);
      if (existing) {
        if (!existing.ruanganKodes.includes(r.location.kode)) existing.ruanganKodes.push(r.location.kode);
        continue;
      }
      byId.set(t.id, {
        id: t.id,
        kode: t.kode,
        nama: t.nama,
        kategori: t.kategori as LabKategoriDTO,
        waktuTunggu: t.waktuTunggu ?? null,
        ruanganKodes: [r.location.kode],
        harga: tarifTerpakai(t.tarif, tarif)?.harga ?? null,
      });
    }
    return [...byId.values()];
  }

  return { listLabTestTersedia };
}

export const layananUnitLabService = makeLayananUnitLabService();
