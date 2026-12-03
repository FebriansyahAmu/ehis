// C-A22 GET   /api/v1/eklaim/konfigurasi — konfigurasi konektor; kunci TIDAK pernah dikembalikan
//            (eklaim.konfigurasi:read)
// C-A22 PATCH /api/v1/eklaim/konfigurasi — URL, kunci (tulis-saja), kode tarif, bulan wajib RME
//            (eklaim.konfigurasi:update). Mode tetap dari env EKLAIM_MODE.

import { route } from "@/lib/http/route";
import { SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";
import * as koneksiService from "@/lib/services/eklaim/koneksiService";

export const GET = route({
  resource: "eklaim.konfigurasi",
  action: "read",
  handler: () => koneksiService.getKonfigurasi(),
});

export const PATCH = route({
  resource: "eklaim.konfigurasi",
  action: "update",
  body: SimpanKonfigurasiInput,
  handler: ({ body, actor }) => koneksiService.simpanKonfigurasi(body, actor),
});
