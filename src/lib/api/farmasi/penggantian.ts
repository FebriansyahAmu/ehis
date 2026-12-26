import { api } from "@/lib/api/client";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type { IsiTroliDTO, PenarikanBody, PenggantianBody } from "@/lib/schemas/resep/penggantian";

const milik = (itemId: string) => `/farmasi/penggantian/${encodeURIComponent(itemId)}`;

export async function getIsiTroli(signal?: AbortSignal, tanpaPulihSesi = false): Promise<IsiTroliDTO> {
  const { data } = await api.get<IsiTroliDTO>("/farmasi/penggantian", { signal, tanpaPulihSesi });
  return data;
}

export async function listPendampingPenggantian(itemId: string, signal?: AbortSignal): Promise<PetugasPilihanDTO[]> {
  const { data } = await api.get<PetugasPilihanDTO[]>(`${milik(itemId)}/petugas`, { signal });
  return data;
}

export async function konfirmasiPendampingPenggantian(itemId: string, input: KonfirmasiPetugasInput): Promise<BuktiPetugasDTO> {
  const { data } = await api.post<BuktiPetugasDTO>(`${milik(itemId)}/petugas`, input);
  return data;
}

export async function gantiObatTroli(itemId: string, input: PenggantianBody, idempotencyKey: string): Promise<IsiTroliDTO> {
  const { data } = await api.post<IsiTroliDTO>(milik(itemId), input, { idempotencyKey });
  return data;
}

export async function tarikObatTroli(itemId: string, input: PenarikanBody, idempotencyKey: string): Promise<IsiTroliDTO> {
  const { data } = await api.post<IsiTroliDTO>(`${milik(itemId)}/tarik`, input, { idempotencyKey });
  return data;
}
