import { api } from "@/lib/api/client";
import { kumpulkanHalaman, type Halaman, type PilihHalaman } from "@/lib/api/halaman";
import type {
  AntreanDetailDTO,
  AntreanDTO,
  BatalAntreanInput,
  TautkanPasienInput,
  UbahStatusInput,
} from "@/lib/schemas/antrean/antrean";
import type { CaraBayar, JenisPasien, StatusAntrean } from "@/lib/schemas/antrean/nilai";

const MAKS_PER_HALAMAN = 200;

export interface SaringHalaman extends PilihHalaman {
  tanggal?: string;
  diubahSejak?: string;
}

export interface SaringDaftarAntrean extends SaringHalaman {
  status?: readonly StatusAntrean[];
  jenisPasien?: JenisPasien;
  caraBayar?: CaraBayar;
  poliId?: string;
  loketId?: string;
  kunjunganId?: string;
}

export type HalamanAntrean = Halaman<AntreanDTO>;

const jalur = (id: string) => `/antrean/${encodeURIComponent(id)}`;

export const semuaHalaman = <H extends HalamanAntrean>(ambil: (pilih: PilihHalaman) => Promise<H>): Promise<H> =>
  kumpulkanHalaman(ambil, { limit: MAKS_PER_HALAMAN });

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
