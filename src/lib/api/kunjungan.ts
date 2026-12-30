// API kunjungan (browser). Tipe DI-REUSE dari schema server (`import type`) → kontrak
// FE↔BE selalu selaras, nol kode server ter-bundle. Endpoint: /api/v1/kunjungan.

import { api } from "@/lib/api/client";
import { kumpulkanHalaman } from "@/lib/api/halaman";
import type { BelumSelesai } from "@/lib/kunjungan/belumSelesai";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type {
  RegisterKunjunganInput,
  ChangePenjaminInput,
  LinkRujukanInput,
  SetPaketInput,
  CancelKunjunganInput,
  CancelEligibilityDTO,
  KunjunganDTO,
  KunjunganListItemDTO,
  AksiStatus,
} from "@/lib/schemas/kunjungan";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import type { KlaimTerkaitDTO } from "@/lib/schemas/eklaim/klaimTerkait";

export type { KlaimTerkaitDTO };
export type { RegisterKunjunganInput, ChangePenjaminInput, LinkRujukanInput, CancelKunjunganInput, CancelEligibilityDTO, KunjunganDTO, KunjunganListItemDTO };

export interface RegisterKunjunganResult {
  kunjungan: KunjunganDTO;
  /** Pesan sukses dari server (untuk toast). */
  message?: string;
}

export async function listRiwayatPasien(patientId: string, signal?: AbortSignal): Promise<KunjunganListItemDTO[]> {
  return (await api.get<KunjunganListItemDTO[]>(`/patients/${encodeURIComponent(patientId)}/kunjungan`, { signal })).data;
}

/** POST /kunjungan — Pendaftaran Kunjungan Baru (RJ) + SEP (BPJS, mock terbit). */
export async function registerKunjungan(
  input: RegisterKunjunganInput,
  signal?: AbortSignal,
): Promise<RegisterKunjunganResult> {
  const r = await api.post<KunjunganDTO>("/kunjungan", input, { signal });
  return { kunjungan: r.data, message: r.message };
}

/** POST /kunjungan/:id/penjamin — Ubah Penjamin (ganti penjamin + BPJS terbitkan/ganti SEP). */
export async function changePenjamin(
  id: string,
  input: ChangePenjaminInput,
  signal?: AbortSignal,
): Promise<{ kunjungan: KunjunganDTO; message?: string }> {
  const r = await api.post<KunjunganDTO>(`/kunjungan/${encodeURIComponent(id)}/penjamin`, input, { signal });
  return { kunjungan: r.data, message: r.message };
}

/** POST /kunjungan/:id/paket — set/ganti/lepas Paket Layanan (tab Ubah Paket). Emit recordBus
 *  "order" → widget Total Tagihan header + billing (mini widget / gate) ikut refresh. */
export async function setKunjunganPaket(
  id: string,
  paketId: string | null,
  signal?: AbortSignal,
): Promise<{ kunjungan: KunjunganDTO; message?: string }> {
  const body: SetPaketInput = { paketId };
  const r = await api.post<KunjunganDTO>(`/kunjungan/${encodeURIComponent(id)}/paket`, body, { signal });
  emitRecordChange(id, "order");
  return { kunjungan: r.data, message: r.message };
}

/** POST /kunjungan/:id/rujukan-bpjs — tautkan rujukan BPJS + sinkronkan SEP (tab Surat Rujukan).
 *  Emit recordBus "order" → header SEP chip / billing ikut refresh. */
export async function linkKunjunganRujukan(
  id: string,
  input: LinkRujukanInput,
  signal?: AbortSignal,
): Promise<{ kunjungan: KunjunganDTO; message?: string }> {
  const r = await api.post<KunjunganDTO>(`/kunjungan/${encodeURIComponent(id)}/rujukan-bpjs`, input, { signal });
  emitRecordChange(id, "order");
  return { kunjungan: r.data, message: r.message };
}

export async function getCancelEligibility(id: string, signal?: AbortSignal): Promise<CancelEligibilityDTO> {
  const { data } = await api.get<CancelEligibilityDTO>(`/kunjungan/${encodeURIComponent(id)}/batalkan`, { signal });
  return data;
}

export async function cancelKunjungan(
  id: string,
  input: CancelKunjunganInput,
  signal?: AbortSignal,
): Promise<{ kunjungan: KunjunganDTO; message?: string }> {
  const r = await api.post<KunjunganDTO>(`/kunjungan/${encodeURIComponent(id)}/batalkan`, input, { signal });
  return { kunjungan: r.data, message: r.message };
}

/** GET /kunjungan/:id — detail (incl. rujukan + SEP untuk cetak). */
export async function getKunjungan(id: string, signal?: AbortSignal): Promise<KunjunganDTO> {
  const { data } = await api.get<KunjunganDTO>(`/kunjungan/${encodeURIComponent(id)}`, { signal });
  return data;
}

/** GET /kunjungan/:id/diagnosa-utama — diagnosa UTAMA (primary) kunjungan (pra-isi rujukan kontrol). */
export async function getDiagnosaUtama(
  id: string,
  signal?: AbortSignal,
): Promise<{ kode: string | null; nama: string | null }> {
  const { data } = await api.get<{ kode: string | null; nama: string | null }>(
    `/kunjungan/${encodeURIComponent(id)}/diagnosa-utama`,
    { signal },
  );
  return data;
}

export async function transitionKunjungan(
  id: string,
  action: AksiStatus,
  expectedVersion?: number,
  opts?: {
    bedId?: string;
    waktuSelesai?: string; // "YYYY-MM-DDTHH:mm" — complete/re-complete
    disposisi?: DisposisiInput; // wajib saat complete
    alasanReopen?: string; // opsional saat reopen
    resetSelesai?: boolean; // reopen "perbaikan menyeluruh": kosongkan tgl keluar (default false)
    konfirmasiKlaim?: boolean; // reopen kunjungan yang klaimnya final/terkirim (EG-25)
    signal?: AbortSignal;
  },
): Promise<KunjunganDTO> {
  const { data } = await api.patch<KunjunganDTO>(
    `/kunjungan/${encodeURIComponent(id)}/status`,
    {
      action,
      expectedVersion,
      bedId: opts?.bedId,
      waktuSelesai: opts?.waktuSelesai,
      disposisi: opts?.disposisi,
      alasanReopen: opts?.alasanReopen,
      resetSelesai: opts?.resetSelesai,
      konfirmasiKlaim: opts?.konfirmasiKlaim,
    },
    { signal: opts?.signal },
  );
  return data;
}

export interface ListKunjunganParams {
  unit?: string;
  status?: string;
  patientId?: string;
  dari?: string; // "YYYY-MM-DD" — filter periode (inklusif)
  sampai?: string; // "YYYY-MM-DD" — filter periode (inklusif)
  hari?: "ini" | "sebelumnya";
  belumDiadmisi?: "1";
  cursor?: string;
  limit?: number;
}

/** GET /kunjungan — worklist (cursor pagination). */
export async function listKunjungan(
  params: ListKunjunganParams,
  signal?: AbortSignal,
): Promise<{ items: KunjunganListItemDTO[]; cursor: string | null }> {
  const { data, meta } = await api.get<KunjunganListItemDTO[]>("/kunjungan", { query: { ...params }, signal });
  const cursor = (meta as { cursor?: string | null } | undefined)?.cursor ?? null;
  return { items: data, cursor };
}

const BATAS_HALAMAN = { limit: 50, maks: 10 };
export const MAKS_KUNJUNGAN = BATAS_HALAMAN.limit * BATAS_HALAMAN.maks;

export const kumpulkanKunjungan = (saring: Omit<ListKunjunganParams, "cursor" | "limit">, signal?: AbortSignal) =>
  kumpulkanHalaman((halaman) => listKunjungan({ ...saring, ...halaman }, signal), BATAS_HALAMAN);

const gabungKunjungan = (utama: KunjunganListItemDTO[], tambahan: KunjunganListItemDTO[]): KunjunganListItemDTO[] => {
  const ada = new Set(utama.map((k) => k.id));
  return [...utama, ...tambahan.filter((k) => !ada.has(k.id))];
};

export async function muatWorklistUnit(unit: "IGD" | "RawatInap", signal?: AbortSignal) {
  const [aktif, hariIni, terbaru] = await Promise.all([
    kumpulkanKunjungan({ unit }, signal),
    kumpulkanKunjungan({ unit, status: "Completed", hari: "ini" }, signal),
    listKunjungan({ unit, status: "Completed", limit: BATAS_HALAMAN.limit }, signal),
  ]);
  return {
    aktif: aktif.items,
    selesai: gabungKunjungan(hariIni.items, terbaru.items),
    terpotong: aktif.cursor !== null || hariIni.cursor !== null,
  };
}

export const listBelumDiadmisi = async (signal?: AbortSignal): Promise<KunjunganListItemDTO[]> =>
  (await kumpulkanKunjungan({ belumDiadmisi: "1" }, signal)).items;

export async function listRjBelumSelesai(signal?: AbortSignal): Promise<BelumSelesai> {
  const { items, cursor } = await kumpulkanKunjungan({ unit: "RawatJalan", hari: "sebelumnya" }, signal);
  return { daftar: items, lebih: cursor !== null };
}

/** GET /kunjungan/:id/klaim-terkait — klaim E-Klaim yang memuat kunjungan (null = belum diklaim). EG-25. */
export async function getKlaimTerkait(id: string, signal?: AbortSignal): Promise<KlaimTerkaitDTO | null> {
  const { data } = await api.get<KlaimTerkaitDTO | null>(`/kunjungan/${encodeURIComponent(id)}/klaim-terkait`, { signal });
  return data;
}
