// Klien API catatan & komentar klaim (C-A23) — `GET/POST /eklaim/klaim/:id/catatan`,
// `PATCH/DELETE /eklaim/klaim/:id/catatan/:cid`, `POST /eklaim/klaim/:id/catatan/:cid/balasan`.
// Setiap tulis mengembalikan daftar terbaru (disematkan dulu, lalu terbaru) supaya tampilan tidak perlu
// memuat ulang. Catatan TIDAK mengubah versi klaim (tidak memblokir simpan koding yang sedang berjalan).
// Sumber `contoh` (NEXT_PUBLIC_EKLAIM_SUMBER=contoh) → simulasi di memori browser (storeCatatanContoh).

import { api } from "@/lib/api/client";
import type { BalasKomentarInput, CatatanKlaimDTO, TambahCatatanInput, UbahCatatanInput } from "@/lib/schemas/eklaim/catatan";
import {
  balasKomentarContoh,
  hapusCatatanContoh,
  listCatatanContoh,
  tambahCatatanContoh,
  ubahCatatanContoh,
} from "@/lib/eklaim/dataContoh/storeCatatanContoh";
import { SUMBER_EKLAIM } from "./klaim";
import { layani } from "./layaniContoh";

export type * from "@/lib/schemas/eklaim/catatan";

const contoh = SUMBER_EKLAIM === "contoh";
const jalur = (klaimId: string, catatanId?: string) =>
  `/eklaim/klaim/${encodeURIComponent(klaimId)}/catatan${catatanId ? `/${encodeURIComponent(catatanId)}` : ""}`;

export async function listCatatan(klaimId: string, signal?: AbortSignal): Promise<CatatanKlaimDTO[]> {
  if (contoh) return layani(() => listCatatanContoh(klaimId), signal, 220);
  const { data } = await api.get<CatatanKlaimDTO[]>(jalur(klaimId), { signal });
  return data;
}

export async function tambahCatatan(klaimId: string, input: TambahCatatanInput): Promise<CatatanKlaimDTO[]> {
  if (contoh) return layani(() => tambahCatatanContoh(klaimId, input), undefined, 380);
  const { data } = await api.post<CatatanKlaimDTO[]>(jalur(klaimId), input);
  return data;
}

export async function ubahCatatan(klaimId: string, catatanId: string, input: UbahCatatanInput): Promise<CatatanKlaimDTO[]> {
  if (contoh) return layani(() => ubahCatatanContoh(klaimId, catatanId, input), undefined, 320);
  const { data } = await api.patch<CatatanKlaimDTO[]>(jalur(klaimId, catatanId), input);
  return data;
}

export async function balasKomentar(klaimId: string, catatanId: string, input: BalasKomentarInput): Promise<CatatanKlaimDTO[]> {
  if (contoh) return layani(() => balasKomentarContoh(klaimId, catatanId, input), undefined, 340);
  const { data } = await api.post<CatatanKlaimDTO[]>(`${jalur(klaimId, catatanId)}/balasan`, input);
  return data;
}

export async function hapusCatatan(klaimId: string, catatanId: string): Promise<CatatanKlaimDTO[]> {
  if (contoh) return layani(() => hapusCatatanContoh(klaimId, catatanId), undefined, 320);
  const { data } = await api.del<CatatanKlaimDTO[]>(jalur(klaimId, catatanId));
  return data;
}
