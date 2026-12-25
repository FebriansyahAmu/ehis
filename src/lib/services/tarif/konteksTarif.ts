import type { Actor } from "@/lib/auth/actor";
import { loadKunjunganInScope } from "@/lib/services/clinicalScope";
import { urutanTarif, type JenisLayanan, type KunciTarif, type KunjunganBertarif } from "./kunciTarif";

const TARIF_ACUAN: KunjunganBertarif = { unit: "IGD", kelas: null, kelasHak: null, penjaminTipe: "Umum" };

export async function urutanTarifKunjungan(kunjunganId: string | undefined, jenis: JenisLayanan, actor: Actor): Promise<KunciTarif[]> {
  return urutanTarif(kunjunganId ? await loadKunjunganInScope(kunjunganId, actor) : TARIF_ACUAN, jenis);
}
