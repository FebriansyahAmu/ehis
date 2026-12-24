import { api } from "@/lib/api/client";
import type {
  CariPasienFarmasiInput,
  KunjunganFarmasiDTO,
  TiketFarmasiDTO,
} from "@/lib/schemas/antrean/anjunganFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";

const DASAR = "/antrean/farmasi";

export async function cariPasienFarmasi(
  input: CariPasienFarmasiInput,
  signal?: AbortSignal,
): Promise<KunjunganFarmasiDTO[]> {
  return (await api.post<KunjunganFarmasiDTO[]>(`${DASAR}/anjungan/cari`, input, { signal })).data;
}

export async function ambilNomorFarmasi(kodebooking: string, signal?: AbortSignal): Promise<TiketFarmasiDTO> {
  return (await api.post<TiketFarmasiDTO>(`${DASAR}/anjungan/nomor`, { kodebooking }, { signal })).data;
}

export async function beriNomorFarmasi(kodebooking: string): Promise<AntreanDTO> {
  return (await api.post<AntreanDTO>(`${DASAR}/nomor`, { kodebooking })).data;
}
