// API triase (browser). Tipe DI-REUSE dari schema server (`import type`) → kontrak
// FE↔BE selaras. Endpoint: /api/v1/kunjungan/:id/triase (GET terbaru · POST simpan).

import { api } from "@/lib/api/client";
import type {
  PasienTriaseDTO,
  TriaseDTO,
  TriaseInput,
  TriasePraDTO,
  TriasePraInput,
} from "@/lib/schemas/triase";

export type { PasienTriaseDTO, TriaseDTO, TriaseInput, TriasePraDTO, TriasePraInput };

/** GET /kunjungan/:id/triase — pengkajian triase terbaru (null bila belum ada). */
export async function getTriase(kunjunganId: string, signal?: AbortSignal): Promise<TriaseDTO | null> {
  const { data } = await api.get<TriaseDTO | null>(
    `/kunjungan/${encodeURIComponent(kunjunganId)}/triase`,
    { signal },
  );
  return data;
}

/** POST /kunjungan/:id/triase — simpan pengkajian baru (append) + sinkron triaseLevel. */
export async function saveTriase(
  kunjunganId: string,
  input: TriaseInput,
  signal?: AbortSignal,
): Promise<TriaseDTO> {
  const { data } = await api.post<TriaseDTO>(
    `/kunjungan/${encodeURIComponent(kunjunganId)}/triase`,
    input,
    { signal },
  );
  return data;
}

// ── Pra-pendaftaran ──────────────────────────────────────────────────────────

/** POST /triase — triase sebelum pasien didaftarkan (pasien master / nama saja). */
export async function saveTriasePra(input: TriasePraInput, signal?: AbortSignal): Promise<TriaseDTO> {
  const { data } = await api.post<TriaseDTO>("/triase", input, { signal });
  return data;
}

/** GET /triase — triase belum tertaut pada hari RS `tanggal` (konsol IGD, gate clinical.igd). */
export async function listTriaseBelumTertaut(
  tanggal: string,
  signal?: AbortSignal,
): Promise<TriasePraDTO[]> {
  const { data } = await api.get<TriasePraDTO[]>("/triase", { query: { tanggal }, signal });
  return data;
}

/** GET /registrasi/triase-igd — sama, untuk loket (Daftar Kunjungan IGD); pasien disorot di atas. */
export async function listTriaseUntukLoket(
  tanggal: string,
  pasienId?: string,
  signal?: AbortSignal,
): Promise<TriasePraDTO[]> {
  const { data } = await api.get<TriasePraDTO[]>("/registrasi/triase-igd", {
    query: { tanggal, ...(pasienId ? { pasienId } : {}) },
    signal,
  });
  return data;
}

/** GET /triase/cari-pasien — cari pasien master dari dialog triase (nama · No. RM · NIK). */
export async function cariPasienTriase(q: string, signal?: AbortSignal): Promise<PasienTriaseDTO[]> {
  const { data } = await api.get<PasienTriaseDTO[]>("/triase/cari-pasien", { query: { q }, signal });
  return data;
}
