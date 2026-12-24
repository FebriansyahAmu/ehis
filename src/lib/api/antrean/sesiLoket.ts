import type { z } from "zod";
import { api } from "@/lib/api/client";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type {
  BukaSesiInput,
  PanggilanLoketDTO,
  PanggilPasienInput,
  RiwayatLoketDTO,
  SesiLoketDTO,
} from "@/lib/schemas/antrean/sesiLoket";

function klienSesi(dasar: string) {
  const jalur = (id: string) => `${dasar}/${encodeURIComponent(id)}`;
  return {
    list: async (signal?: AbortSignal) => (await api.get<SesiLoketDTO[]>(dasar, { signal })).data,
    riwayat: async (id: string, signal?: AbortSignal) =>
      (await api.get<RiwayatLoketDTO[]>(`${jalur(id)}/riwayat`, { signal })).data,
    buka: async (input: z.input<typeof BukaSesiInput>) => (await api.post<SesiLoketDTO>(dasar, input)).data,
    tutup: async (id: string) => (await api.post<SesiLoketDTO>(`${jalur(id)}/tutup`)).data,
    panggilBerikutnya: async (id: string) =>
      (await api.post<PanggilanLoketDTO>(`${jalur(id)}/panggil-berikutnya`)).data,
  };
}

export const sesiLoket: Record<LayananLoket, ReturnType<typeof klienSesi>> = {
  Admisi: klienSesi("/antrean/sesi"),
  Farmasi: klienSesi("/antrean/farmasi/sesi"),
};

export async function listPosFarmasi(signal?: AbortSignal): Promise<PosDTO[]> {
  return (await api.get<PosDTO[]>("/antrean/farmasi/pos", { signal })).data;
}

export async function panggilPasienFarmasi(antreanId: string, input: PanggilPasienInput): Promise<AntreanDTO> {
  return (await api.post<AntreanDTO>(`/antrean/farmasi/panggil/${encodeURIComponent(antreanId)}`, input)).data;
}
