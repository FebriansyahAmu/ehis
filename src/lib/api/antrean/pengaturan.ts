import type { z } from "zod";
import { api } from "@/lib/api/client";
import type {
  BuatLoketInput,
  BuatPoliInput,
  BuatPosInput,
  CalonPoliDTO,
  DepoDTO,
  LoketDTO,
  PoliAntreanDTO,
  PosDTO,
  UbahLoketInput,
  UbahPoliInput,
  UbahPosInput,
} from "@/lib/schemas/antrean/pengaturan";

type Isian<T extends z.ZodType> = z.input<T>;

const jalur = (jenis: "pos" | "loket" | "poli", id: string) => `/antrean/${jenis}/${encodeURIComponent(id)}`;

export async function listPos(signal?: AbortSignal): Promise<PosDTO[]> {
  return (await api.get<PosDTO[]>("/antrean/pos", { signal })).data;
}

export async function buatPos(input: Isian<typeof BuatPosInput>): Promise<PosDTO> {
  return (await api.post<PosDTO>("/antrean/pos", input)).data;
}

export async function ubahPos(id: string, input: Isian<typeof UbahPosInput>): Promise<PosDTO> {
  return (await api.patch<PosDTO>(jalur("pos", id), input)).data;
}

export async function hapusPos(id: string, expectedVersion: number): Promise<void> {
  await api.del(jalur("pos", id), { query: { expectedVersion } });
}

export async function buatLoket(posId: string, input: Isian<typeof BuatLoketInput>): Promise<LoketDTO> {
  return (await api.post<LoketDTO>(`${jalur("pos", posId)}/loket`, input)).data;
}

export async function ubahLoket(id: string, input: Isian<typeof UbahLoketInput>): Promise<LoketDTO> {
  return (await api.patch<LoketDTO>(jalur("loket", id), input)).data;
}

export async function hapusLoket(id: string, expectedVersion: number): Promise<void> {
  await api.del(jalur("loket", id), { query: { expectedVersion } });
}

export async function listDepo(signal?: AbortSignal): Promise<DepoDTO[]> {
  return (await api.get<DepoDTO[]>("/antrean/depo", { signal })).data;
}

export async function listPoliAntrean(signal?: AbortSignal): Promise<PoliAntreanDTO[]> {
  return (await api.get<PoliAntreanDTO[]>("/antrean/poli", { signal })).data;
}

export async function listCalonPoli(signal?: AbortSignal): Promise<CalonPoliDTO[]> {
  return (await api.get<CalonPoliDTO[]>("/antrean/poli/calon", { signal })).data;
}

export async function buatPoliAntrean(input: Isian<typeof BuatPoliInput>): Promise<PoliAntreanDTO> {
  return (await api.post<PoliAntreanDTO>("/antrean/poli", input)).data;
}

export async function ubahPoliAntrean(id: string, input: Isian<typeof UbahPoliInput>): Promise<PoliAntreanDTO> {
  return (await api.patch<PoliAntreanDTO>(jalur("poli", id), input)).data;
}
