// Klien API catatan & komentar klaim (C-A23) — `GET/POST /eklaim/klaim/:id/catatan`,
// `PATCH/DELETE /eklaim/klaim/:id/catatan/:cid`, `POST /eklaim/klaim/:id/catatan/:cid/balasan`.
// Setiap tulis mengembalikan daftar terbaru (disematkan dulu, lalu terbaru) supaya tampilan tidak perlu
// memuat ulang. Catatan TIDAK mengubah versi klaim (tidak memblokir simpan koding yang sedang berjalan).
// SEMENTARA dilayani data contoh di memori (storeCatatanContoh).

import type { BalasKomentarInput, CatatanKlaimDTO, TambahCatatanInput, UbahCatatanInput } from "@/lib/schemas/eklaim/catatan";
import {
  balasKomentarContoh,
  hapusCatatanContoh,
  listCatatanContoh,
  tambahCatatanContoh,
  ubahCatatanContoh,
} from "@/lib/eklaim/dataContoh/storeCatatanContoh";
import { layani } from "./layaniContoh";

export type * from "@/lib/schemas/eklaim/catatan";

export function listCatatan(klaimId: string, signal?: AbortSignal): Promise<CatatanKlaimDTO[]> {
  return layani(() => listCatatanContoh(klaimId), signal, 220);
}

export function tambahCatatan(klaimId: string, input: TambahCatatanInput): Promise<CatatanKlaimDTO[]> {
  return layani(() => tambahCatatanContoh(klaimId, input), undefined, 380);
}

export function ubahCatatan(klaimId: string, catatanId: string, input: UbahCatatanInput): Promise<CatatanKlaimDTO[]> {
  return layani(() => ubahCatatanContoh(klaimId, catatanId, input), undefined, 320);
}

export function balasKomentar(klaimId: string, catatanId: string, input: BalasKomentarInput): Promise<CatatanKlaimDTO[]> {
  return layani(() => balasKomentarContoh(klaimId, catatanId, input), undefined, 340);
}

export function hapusCatatan(klaimId: string, catatanId: string): Promise<CatatanKlaimDTO[]> {
  return layani(() => hapusCatatanContoh(klaimId, catatanId), undefined, 320);
}
