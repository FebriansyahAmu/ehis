import { api } from "@/lib/api/client";
import type {
  AntreanDetailDTO,
  AntreanDTO,
  BatalAntreanInput,
  TautkanPasienInput,
  UbahStatusInput,
} from "@/lib/schemas/antrean/antrean";
import type { CaraBayar, JenisPasien, StatusAntrean } from "@/lib/schemas/antrean/nilai";

export interface SaringDaftarAntrean {
  tanggal?: string;
  status?: readonly StatusAntrean[];
  jenisPasien?: JenisPasien;
  caraBayar?: CaraBayar;
  poliId?: string;
  loketId?: string;
  diubahSejak?: string;
  cursor?: string;
  limit?: number;
}

export interface HalamanAntrean {
  items: AntreanDTO[];
  cursor: string | null;
}

const jalur = (id: string) => `/antrean/${encodeURIComponent(id)}`;

export async function listAntrean(saring: SaringDaftarAntrean = {}, signal?: AbortSignal): Promise<HalamanAntrean> {
  const { status, ...lain } = saring;
  const { data, meta } = await api.get<AntreanDTO[]>("/antrean", {
    query: { ...lain, status: status?.length ? status.join(",") : undefined },
    signal,
  });
  return { items: data, cursor: (meta as { cursor?: string | null } | undefined)?.cursor ?? null };
}

export async function getAntrean(id: string, signal?: AbortSignal): Promise<AntreanDetailDTO> {
  return (await api.get<AntreanDetailDTO>(jalur(id), { signal })).data;
}

export async function ubahStatusAntrean(id: string, input: UbahStatusInput): Promise<AntreanDTO> {
  return (await api.patch<AntreanDTO>(`${jalur(id)}/status`, input)).data;
}

export async function tautkanPasien(id: string, input: TautkanPasienInput): Promise<AntreanDTO> {
  return (await api.put<AntreanDTO>(`${jalur(id)}/pasien`, input)).data;
}

export async function batalkanAntrean(id: string, input: BatalAntreanInput): Promise<AntreanDTO> {
  return (await api.post<AntreanDTO>(`${jalur(id)}/batal`, input)).data;
}
