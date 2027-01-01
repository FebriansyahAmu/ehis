import { api } from "@/lib/api/client";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { BatasTerapiDTO, KonfirmasiSaksiInput, PutuskanBatasInput, RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { BuktiPetugasDTO, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";

const jalur = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/batas-terapi`;

export async function getBatasTerapi(kunjunganId: string, signal?: AbortSignal, latar = false): Promise<BatasTerapiDTO> {
  return (await api.get<BatasTerapiDTO>(jalur(kunjunganId), { signal, tanpaPulihSesi: latar })).data;
}

export async function getRingkasResusitasi(kunjunganId: string, signal?: AbortSignal, latar = false): Promise<RingkasResusitasiDTO> {
  return (await api.get<RingkasResusitasiDTO>(`${jalur(kunjunganId)}/ringkas`, { signal, tanpaPulihSesi: latar })).data;
}

export async function putuskanBatasTerapi(kunjunganId: string, input: PutuskanBatasInput, idempotencyKey: string): Promise<BatasTerapiDTO> {
  const { data } = await api.post<BatasTerapiDTO>(jalur(kunjunganId), input, { idempotencyKey });
  emitRecordChange(kunjunganId, "resusitasi");
  return data;
}

export async function listSaksiBatasTerapi(kunjunganId: string, signal?: AbortSignal): Promise<PetugasPilihanDTO[]> {
  return (await api.get<PetugasPilihanDTO[]>(`${jalur(kunjunganId)}/saksi`, { signal })).data;
}

export async function konfirmasiSaksiBatasTerapi(kunjunganId: string, input: KonfirmasiSaksiInput): Promise<BuktiPetugasDTO> {
  return (await api.post<BuktiPetugasDTO>(`${jalur(kunjunganId)}/saksi`, input)).data;
}
