import type { z } from "zod";
import { api } from "@/lib/api/client";
import type {
  BukaSesiInput,
  PanggilanLoketDTO,
  RiwayatLoketDTO,
  SesiLoketDTO,
} from "@/lib/schemas/antrean/sesiLoket";

const jalur = (id: string) => `/antrean/sesi/${encodeURIComponent(id)}`;

export async function listSesiLoket(signal?: AbortSignal): Promise<SesiLoketDTO[]> {
  return (await api.get<SesiLoketDTO[]>("/antrean/sesi", { signal })).data;
}

export async function listRiwayatLoket(sesiId: string, signal?: AbortSignal): Promise<RiwayatLoketDTO[]> {
  return (await api.get<RiwayatLoketDTO[]>(`${jalur(sesiId)}/riwayat`, { signal })).data;
}

export async function bukaLoket(input: z.input<typeof BukaSesiInput>): Promise<SesiLoketDTO> {
  return (await api.post<SesiLoketDTO>("/antrean/sesi", input)).data;
}

export async function tutupLoket(sesiId: string): Promise<SesiLoketDTO> {
  return (await api.post<SesiLoketDTO>(`${jalur(sesiId)}/tutup`)).data;
}

export async function panggilBerikutnya(sesiId: string): Promise<PanggilanLoketDTO> {
  return (await api.post<PanggilanLoketDTO>(`${jalur(sesiId)}/panggil-berikutnya`)).data;
}
