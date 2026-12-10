// Klien API berkas klaim (C-A26) — `GET/POST /eklaim/klaim/:id/berkas` (daftar + unggah multipart),
// `POST …/berkas/tarik` · `POST …/berkas/tarik-semua` · `PATCH/DELETE …/berkas/:bid` · `GET …/berkas/:bid/isi` (biner).
// Tulis tarik/unggah mengembalikan daftar terbaru (sumber + berkas) supaya tampilan tidak memuat ulang.
// Sumber `contoh` (NEXT_PUBLIC_EKLAIM_SUMBER=contoh) → simulasi di memori browser (storeBerkasContoh).

import { api, type BerkasUnduhan } from "@/lib/api/client";
import type { BerkasDTO, BerkasKlaimDTO, JenisTarik, JenisUnggah, TarikSemuaHasilDTO, UbahBerkasInput } from "@/lib/schemas/eklaim/berkas";
import {
  hapusBerkasContoh,
  isiBerkasContoh,
  listBerkasContoh,
  tarikBerkasContoh,
  tarikSemuaContoh,
  ubahBerkasContoh,
  unggahBerkasContoh,
} from "@/lib/eklaim/dataContoh/storeBerkasContoh";
import { SUMBER_EKLAIM } from "./klaim";
import { layani } from "./layaniContoh";

export type * from "@/lib/schemas/eklaim/berkas";

const contoh = SUMBER_EKLAIM === "contoh";
const jalur = (klaimId: string, sisa = "") => `/eklaim/klaim/${encodeURIComponent(klaimId)}/berkas${sisa}`;
const satu = (klaimId: string, berkasId: string, sisa = "") => jalur(klaimId, `/${encodeURIComponent(berkasId)}${sisa}`);

export async function listBerkas(klaimId: string, signal?: AbortSignal): Promise<BerkasKlaimDTO> {
  if (contoh) return layani(() => listBerkasContoh(klaimId), signal, 240);
  const { data } = await api.get<BerkasKlaimDTO>(jalur(klaimId), { signal });
  return data;
}

export async function tarikBerkas(klaimId: string, jenis: JenisTarik): Promise<BerkasKlaimDTO> {
  if (contoh) return layani(() => tarikBerkasContoh(klaimId, jenis), undefined, 620);
  const { data } = await api.post<BerkasKlaimDTO>(jalur(klaimId, "/tarik"), { jenis });
  return data;
}

export async function tarikSemuaBerkas(klaimId: string): Promise<TarikSemuaHasilDTO> {
  if (contoh) return layani(() => tarikSemuaContoh(klaimId), undefined, 900);
  const { data } = await api.post<TarikSemuaHasilDTO>(jalur(klaimId, "/tarik-semua"));
  return data;
}

export interface UnggahBerkasForm {
  berkas: File;
  jenis: JenisUnggah;
  keterangan: string;
}

export async function unggahBerkas(klaimId: string, input: UnggahBerkasForm): Promise<BerkasKlaimDTO> {
  const form = new FormData();
  form.set("berkas", input.berkas, input.berkas.name);
  form.set("jenis", input.jenis);
  if (input.keterangan.trim()) form.set("keterangan", input.keterangan.trim());
  if (contoh) return layani(() => unggahBerkasContoh(klaimId, form), undefined, 700);
  const { data } = await api.post<BerkasKlaimDTO>(jalur(klaimId), form);
  return data;
}

export async function ubahBerkas(klaimId: string, berkasId: string, input: UbahBerkasInput): Promise<BerkasDTO> {
  if (contoh) return layani(() => ubahBerkasContoh(klaimId, berkasId, input), undefined, 300);
  const { data } = await api.patch<BerkasDTO>(satu(klaimId, berkasId), input);
  return data;
}

export async function hapusBerkas(klaimId: string, berkasId: string): Promise<void> {
  if (contoh) return layani(() => hapusBerkasContoh(klaimId, berkasId), undefined, 300);
  await api.del(satu(klaimId, berkasId));
}

/** Isi berkas (Blob) untuk pratinjau/unduh — tercatat di log akses rekam medis. */
export async function isiBerkas(klaimId: string, berkasId: string, signal?: AbortSignal): Promise<BerkasUnduhan> {
  if (contoh) return layani(() => isiBerkasContoh(klaimId, berkasId), signal, 260);
  return api.berkas(satu(klaimId, berkasId, "/isi"), { signal });
}
