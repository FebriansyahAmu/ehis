import { api } from "@/lib/api/client";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type {
  HasilPeriksaDTO, PengembalianDTO, PengembalianInput, PengembalianKunjunganDTO, PengembalianMasukDTO, PeriksaPengembalianInput,
} from "@/lib/schemas/pengembalian/pengembalian";

const milik = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/pengembalian`;
const masuk = (id: string) => `/farmasi/pengembalian/${encodeURIComponent(id)}`;

export async function getPengembalian(kunjunganId: string, signal?: AbortSignal): Promise<PengembalianKunjunganDTO> {
  const { data } = await api.get<PengembalianKunjunganDTO>(milik(kunjunganId), { signal });
  return data;
}

export async function buatPengembalian(kunjunganId: string, input: PengembalianInput, idempotencyKey: string): Promise<PengembalianDTO> {
  const { data } = await api.post<PengembalianDTO>(milik(kunjunganId), input, { idempotencyKey });
  return data;
}

export async function batalkanPengembalian(kunjunganId: string, id: string): Promise<void> {
  await api.del(`${milik(kunjunganId)}/${encodeURIComponent(id)}`);
}

export async function listPengembalianMasuk(signal?: AbortSignal, tanpaPulihSesi = false): Promise<PengembalianMasukDTO[]> {
  const { data } = await api.get<PengembalianMasukDTO[]>("/farmasi/pengembalian", { signal, tanpaPulihSesi });
  return data;
}

export async function listSaksiPengembalian(id: string, signal?: AbortSignal): Promise<PetugasPilihanDTO[]> {
  const { data } = await api.get<PetugasPilihanDTO[]>(`${masuk(id)}/saksi`, { signal });
  return data;
}

export async function konfirmasiSaksiPengembalian(id: string, input: KonfirmasiPetugasInput): Promise<BuktiPetugasDTO> {
  const { data } = await api.post<BuktiPetugasDTO>(`${masuk(id)}/saksi`, input);
  return data;
}

export async function periksaPengembalian(id: string, input: PeriksaPengembalianInput): Promise<HasilPeriksaDTO> {
  const { data } = await api.post<HasilPeriksaDTO>(`${masuk(id)}/periksa`, input);
  return data;
}
