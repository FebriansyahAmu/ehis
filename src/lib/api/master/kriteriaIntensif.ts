import { api } from "@/lib/api/client";
import type { BerlakukanInput, BuatDrafInput, KriteriaIntensifDTO, KriteriaJenisDTO, SimpanDrafInput } from "@/lib/schemas/master/kriteriaIntensif";

const JALUR = "/master/kriteria-intensif";
const satu = (id: string) => `${JALUR}/${encodeURIComponent(id)}`;

export async function listKriteriaIntensif(signal?: AbortSignal): Promise<KriteriaJenisDTO[]> {
  const { data } = await api.get<KriteriaJenisDTO[]>(JALUR, { signal });
  return data;
}

export async function getKriteriaIntensif(id: string, signal?: AbortSignal): Promise<KriteriaIntensifDTO> {
  const { data } = await api.get<KriteriaIntensifDTO>(satu(id), { signal });
  return data;
}

export async function buatDrafKriteria(input: BuatDrafInput): Promise<KriteriaIntensifDTO> {
  const { data } = await api.post<KriteriaIntensifDTO>(JALUR, input);
  return data;
}

export async function simpanDrafKriteria(id: string, input: SimpanDrafInput): Promise<KriteriaIntensifDTO> {
  const { data } = await api.put<KriteriaIntensifDTO>(satu(id), input);
  return data;
}

export async function hapusDrafKriteria(id: string, expectedVersion: number): Promise<void> {
  await api.del(satu(id), { body: { expectedVersion } });
}

export async function berlakukanKriteria(id: string, input: BerlakukanInput): Promise<KriteriaIntensifDTO> {
  const { data } = await api.post<KriteriaIntensifDTO>(`${satu(id)}/berlakukan`, input);
  return data;
}
