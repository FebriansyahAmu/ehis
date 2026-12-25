// API media kontras Radiologi (browser) — /api/v1/rad/orders/:id/kontras. Tiap tulis mengembalikan keadaan terbaru.

import { api } from "@/lib/api/client";
import type { KontrasDTO, PemberianKontrasBody, ReaksiKontrasBody, SkriningKontrasBody } from "@/lib/schemas/rad/kontras";

const base = (radId: string) => `/rad/orders/${encodeURIComponent(radId)}/kontras`;
const kirim = async (path: string, body: unknown, idempotencyKey?: string): Promise<KontrasDTO> =>
  (await api.post<KontrasDTO>(path, body, { idempotencyKey })).data;
const hapus = async (path: string, alasan: string): Promise<KontrasDTO> => (await api.del<KontrasDTO>(path, { body: { alasan } })).data;

export const getKontras = async (radId: string, signal?: AbortSignal): Promise<KontrasDTO> =>
  (await api.get<KontrasDTO>(base(radId), { signal })).data;
export const simpanSkriningKontras = (radId: string, body: SkriningKontrasBody, idempotencyKey?: string) =>
  kirim(`${base(radId)}/skrining`, body, idempotencyKey);
export const catatPemberianKontras = (radId: string, body: PemberianKontrasBody, idempotencyKey?: string) =>
  kirim(`${base(radId)}/pemberian`, body, idempotencyKey);
export const tandaiTanpaReaksi = (radId: string, itemId: string) => kirim(`${base(radId)}/pemberian/${encodeURIComponent(itemId)}/observasi`, {});
export const hapusPemberianKontras = (radId: string, itemId: string, alasan: string) => hapus(`${base(radId)}/pemberian/${encodeURIComponent(itemId)}`, alasan);
export const catatReaksiKontras = (radId: string, body: ReaksiKontrasBody, idempotencyKey?: string) =>
  kirim(`${base(radId)}/reaksi`, body, idempotencyKey);
export const hapusReaksiKontras = (radId: string, itemId: string, alasan: string) => hapus(`${base(radId)}/reaksi/${encodeURIComponent(itemId)}`, alasan);
