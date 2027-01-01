import { api } from "@/lib/api/client";
import type {
  AksesDaruratDTO, AksesDibukaDTO, AksesPasienDTO, AturPenegakanInput, BukaDaruratInput, PasienDaruratDTO, PenegakanDTO,
} from "@/lib/schemas/akses/akses";

export type { AksesDaruratDTO, AksesDibukaDTO, AksesPasienDTO, AturPenegakanInput, BukaDaruratInput, PasienDaruratDTO, PenegakanDTO };

function wajib<T>(data: T | null | undefined): T {
  if (data === null || data === undefined) throw new Error("Jawaban server kosong");
  return data;
}

export const getAksesPasien = async (kunjunganId: string, signal?: AbortSignal, latar?: boolean): Promise<AksesPasienDTO> =>
  wajib((await api.get<AksesPasienDTO>(`/kunjungan/${kunjunganId}/akses`, { signal, tanpaPulihSesi: latar })).data);

export const cariPasienDarurat = async (noRm: string, signal?: AbortSignal): Promise<PasienDaruratDTO[]> =>
  wajib((await api.get<PasienDaruratDTO[]>("/akses-darurat/pasien", { query: { noRm }, signal })).data);

export const bukaAksesDarurat = async (input: BukaDaruratInput): Promise<AksesDibukaDTO> =>
  wajib((await api.post<AksesDibukaDTO>("/akses-darurat", input)).data);

export const listAksesDarurat = async (hari: number, signal?: AbortSignal): Promise<AksesDaruratDTO[]> =>
  wajib((await api.get<AksesDaruratDTO[]>("/audit/akses-rekam-medis/darurat", { query: { hari }, signal })).data);

export const getPenegakan = async (signal?: AbortSignal): Promise<PenegakanDTO> =>
  wajib((await api.get<PenegakanDTO>("/audit/penegakan-akses", { signal })).data);

export const aturPenegakan = async (input: AturPenegakanInput): Promise<PenegakanDTO> =>
  wajib((await api.post<PenegakanDTO>("/audit/penegakan-akses", input)).data);
