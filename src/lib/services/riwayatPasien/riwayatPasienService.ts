import type { Actor } from "@/lib/auth/actor";
import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import { kunjunganService } from "@/lib/services/kunjunganService";

const MAKS_KUNJUNGAN = 50;

export function makeRiwayatPasienService(kunjungan: Pick<typeof kunjunganService, "getWorklist"> = kunjunganService) {
  async function list(patientId: string, actor: Actor): Promise<KunjunganListItemDTO[]> {
    return (await kunjungan.getWorklist({ patientId, limit: MAKS_KUNJUNGAN }, actor)).items;
  }

  return { list };
}

export const riwayatPasienService = makeRiwayatPasienService();
