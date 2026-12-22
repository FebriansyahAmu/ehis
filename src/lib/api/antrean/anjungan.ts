import type { z } from "zod";
import { api } from "@/lib/api/client";
import type {
  IdentitasPasienInput,
  JadwalAnjunganDTO,
  KesiapanAnjunganDTO,
  PasienAnjunganDTO,
  PasienBaruInput,
  PasienLamaInput,
  TiketDTO,
} from "@/lib/schemas/antrean/anjungan";

const DASAR = "/antrean/anjungan";

export async function getKesiapanAnjungan(signal?: AbortSignal): Promise<KesiapanAnjunganDTO> {
  return (await api.get<KesiapanAnjunganDTO>(`${DASAR}/kesiapan`, { signal })).data;
}

export async function getJadwalAnjungan(signal?: AbortSignal): Promise<JadwalAnjunganDTO[]> {
  return (await api.get<JadwalAnjunganDTO[]>(`${DASAR}/jadwal`, { signal })).data;
}

export async function periksaPasien(input: IdentitasPasienInput, signal?: AbortSignal): Promise<PasienAnjunganDTO> {
  return (await api.post<PasienAnjunganDTO>(`${DASAR}/pasien`, input, { signal })).data;
}

export async function ambilNomorPasienBaru(
  input: z.input<typeof PasienBaruInput>,
  signal?: AbortSignal,
): Promise<TiketDTO> {
  return (await api.post<TiketDTO>(`${DASAR}/pasien-baru`, input, { signal })).data;
}

export async function ambilNomorPasienLama(input: PasienLamaInput, signal?: AbortSignal): Promise<TiketDTO> {
  return (await api.post<TiketDTO>(`${DASAR}/pasien-lama`, input, { signal })).data;
}

export async function cariBooking(kodebooking: string, signal?: AbortSignal): Promise<TiketDTO> {
  return (await api.post<TiketDTO>(`${DASAR}/booking`, { kodebooking }, { signal })).data;
}

export async function checkinBooking(kodebooking: string, signal?: AbortSignal): Promise<TiketDTO> {
  return (await api.post<TiketDTO>(`${DASAR}/checkin`, { kodebooking }, { signal })).data;
}
