import type { z } from "zod";
import { api } from "@/lib/api/client";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type {
  BukaSesiInput,
  MenungguLoketDTO,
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

export async function hitungMenungguLoket(signal?: AbortSignal): Promise<MenungguLoketDTO> {
  return (await api.get<MenungguLoketDTO>("/antrean/sesi/menunggu", { signal, tanpaPulihSesi: true })).data;
}

export async function listPosFarmasi(signal?: AbortSignal): Promise<PosDTO[]> {
  return (await api.get<PosDTO[]>("/antrean/farmasi/pos", { signal })).data;
}

const kirimFarmasi = (aksi: "panggil" | "lewati") => async (antreanId: string, input: PanggilPasienInput) =>
  (await api.post<AntreanDTO>(`/antrean/farmasi/${aksi}/${encodeURIComponent(antreanId)}`, input)).data;

export const panggilPasienFarmasi = kirimFarmasi("panggil");
export const lewatiPasienFarmasi = kirimFarmasi("lewati");
