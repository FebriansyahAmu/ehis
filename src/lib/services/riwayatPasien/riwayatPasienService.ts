import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/riwayatPasien/riwayatPasienDal";
import type { KunjunganRiwayatDTO } from "@/lib/schemas/kunjungan";
import { namaTampilPegawai } from "@/lib/services/actorName";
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
    const [dokter, ruangan] = await Promise.all([
      dal.listNamaDokter(unik(items.map((k) => k.dpjpId))),
      dal.listNamaRuangan(unik(items.map((k) => k.ruanganId))),
    ]);
    const namaDokter = new Map(dokter.map((d) => [d.id, namaTampilPegawai(d.pegawai)]));
    const namaRuangan = new Map(ruangan.map((r) => [r.id, r.nama]));
    return items.map((k) => ({
      ...k,
      dpjpNama: namaDokter.get(k.dpjpId ?? "") ?? null,
      ruanganNama: namaRuangan.get(k.ruanganId ?? "") ?? null,
    }));
  }

  return { list };
}

export const riwayatPasienService = makeRiwayatPasienService();
