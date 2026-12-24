import { api } from "@/lib/api/client";
import type {
  AntreanDetailDTO,
  AntreanDTO,
  BatalAntreanInput,
  TautkanPasienInput,
  UbahStatusInput,
} from "@/lib/schemas/antrean/antrean";
import type { CaraBayar, JenisPasien, StatusAntrean } from "@/lib/schemas/antrean/nilai";

const MAKS_PER_HALAMAN = 200;

export interface SaringHalaman {
  tanggal?: string;
  diubahSejak?: string;
  cursor?: string;
  limit?: number;
}

export interface SaringDaftarAntrean extends SaringHalaman {
  status?: readonly StatusAntrean[];
  jenisPasien?: JenisPasien;
  caraBayar?: CaraBayar;
  poliId?: string;
  loketId?: string;
  kunjunganId?: string;
}

export interface HalamanAntrean {
  items: AntreanDTO[];
  cursor: string | null;
}

const jalur = (id: string) => `/antrean/${encodeURIComponent(id)}`;

export async function semuaHalaman<H extends HalamanAntrean>(
  ambil: (halaman: Pick<SaringHalaman, "cursor" | "limit">) => Promise<H>,
): Promise<H> {
  let halaman = await ambil({ limit: MAKS_PER_HALAMAN });
  const items = [...halaman.items];
  while (halaman.cursor) {
    halaman = await ambil({ limit: MAKS_PER_HALAMAN, cursor: halaman.cursor });
    items.push(...halaman.items);
  }
  return { ...halaman, items };
}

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
