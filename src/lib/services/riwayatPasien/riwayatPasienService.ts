import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/riwayatPasien/riwayatPasienDal";
import type { KunjunganRiwayatDTO } from "@/lib/schemas/kunjungan";
import { kunjunganService } from "@/lib/services/kunjunganService";

const MAKS_KUNJUNGAN = 50;

const unik = (ids: readonly (string | null)[]): string[] => [...new Set(ids.filter((id) => id !== null))];

export function makeRiwayatPasienService(
  deps: { dal?: typeof defaultDal; kunjungan?: Pick<typeof kunjunganService, "getWorklist"> } = {},
) {
  const dal = deps.dal ?? defaultDal;
  const kunjungan = deps.kunjungan ?? kunjunganService;

  async function list(patientId: string, actor: Actor): Promise<KunjunganRiwayatDTO[]> {
    const { items } = await kunjungan.getWorklist({ patientId, limit: MAKS_KUNJUNGAN }, actor);
    const ruangan = await dal.listNamaRuangan(unik(items.map((k) => k.ruanganId)));
    const namaRuangan = new Map(ruangan.map((r) => [r.id, r.nama]));
    return items.map((k) => ({
      ...k,
      ruanganNama: namaRuangan.get(k.ruanganId ?? "") ?? null,
    }));
  }

  return { list };
}

export const riwayatPasienService = makeRiwayatPasienService();
