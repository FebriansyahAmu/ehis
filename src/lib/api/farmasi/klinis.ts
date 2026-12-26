import { api } from "@/lib/api/client";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { CatatanKlinisBody, CatatanKlinisDTO, FarmasiKlinisDTO, HasilPemantauanDTO, LanjutanKlinisBody } from "@/lib/schemas/farmasi/klinis";

const alamat = (resepId: string, ...lagi: string[]) => ["/farmasi/resep", resepId, "klinis", ...lagi].map((s, i) => (i === 0 ? s : encodeURIComponent(s))).join("/");

function kabari(kunjunganId: string): void {
  emitRecordChange(kunjunganId, "cppt");
  emitRecordChange(kunjunganId, "asesmen");
}

export async function getFarmasiKlinis(resepId: string, signal?: AbortSignal): Promise<FarmasiKlinisDTO> {
  const { data } = await api.get<FarmasiKlinisDTO>(alamat(resepId), { signal });
  return data;
}

export async function getHasilPemantauan(resepId: string, catatanId: string, signal?: AbortSignal): Promise<HasilPemantauanDTO> {
  const { data } = await api.get<HasilPemantauanDTO>(alamat(resepId, catatanId, "hasil-terakhir"), { signal });
  return data;
}

export async function buatCatatanKlinis(resepId: string, kunjunganId: string, isi: CatatanKlinisBody, idempotencyKey: string): Promise<CatatanKlinisDTO> {
  const { data } = await api.post<CatatanKlinisDTO>(alamat(resepId), isi, { idempotencyKey });
  kabari(kunjunganId);
  return data;
}

export async function lanjutkanCatatanKlinis(
  resepId: string, kunjunganId: string, catatanId: string, isi: LanjutanKlinisBody, idempotencyKey: string,
): Promise<CatatanKlinisDTO> {
  const { data } = await api.post<CatatanKlinisDTO>(alamat(resepId, catatanId, "lanjutan"), isi, { idempotencyKey });
  kabari(kunjunganId);
  return data;
}

export async function hapusCatatanKlinis(resepId: string, kunjunganId: string, catatanId: string, alasan: string): Promise<void> {
  await api.del<null>(alamat(resepId, catatanId), { body: { alasan } });
  kabari(kunjunganId);
}

export async function hapusLanjutanKlinis(resepId: string, catatanId: string, lanjutanId: string, alasan: string): Promise<CatatanKlinisDTO> {
  const { data } = await api.del<CatatanKlinisDTO>(alamat(resepId, catatanId, "lanjutan", lanjutanId), { body: { alasan } });
  return data;
}
