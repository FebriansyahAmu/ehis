import { api } from "@/lib/api/client";
import type { CariWilayahQuery, HasilCariWilayahDTO, IsiWilayahDTO, WilayahDTO, WilayahQuery } from "@/lib/schemas/master/wilayah";

export type { HasilCariWilayahDTO, IsiWilayahDTO, WilayahAnakDTO, WilayahCariDTO, WilayahDTO } from "@/lib/schemas/master/wilayah";

export async function listWilayah(query: WilayahQuery = {}, signal?: AbortSignal): Promise<WilayahDTO[]> {
  const { data } = await api.get<WilayahDTO[]>("/wilayah", { query, signal });
  return data ?? [];
}

export async function getIsiWilayah(induk?: string, signal?: AbortSignal): Promise<IsiWilayahDTO> {
  const { data } = await api.get<IsiWilayahDTO>("/wilayah/isi", { query: { induk }, signal });
  return data;
}

export async function cariWilayah(query: CariWilayahQuery, signal?: AbortSignal): Promise<HasilCariWilayahDTO> {
  const { data } = await api.get<HasilCariWilayahDTO>("/wilayah/cari", { query, signal });
  return data;
}
