// C-A23 /api/v1/eklaim/klaim/:id/catatan/:catatanId
//   PATCH  → satu perubahan: isi (penulis saja) · disematkan (catatan) · status (komentar). RBAC eklaim.catatan:update.
//   DELETE → hapus (penulis saja; balasan ikut terhapus). RBAC eklaim.catatan:delete.

import { route } from "@/lib/http/route";
import { CatatanParams, UbahCatatanSchema } from "@/lib/schemas/eklaim/berkasInput";
import * as catatan from "@/lib/services/eklaim/catatanService";

export const PATCH = route({
  resource: "eklaim.catatan",
  action: "update",
  params: CatatanParams,
  body: UbahCatatanSchema,
  handler: ({ params, body, actor }) => catatan.ubahCatatan(params.id, params.catatanId, body, actor),
});

export const DELETE = route({
  resource: "eklaim.catatan",
  action: "delete",
  params: CatatanParams,
  handler: ({ params, actor }) => catatan.hapusCatatan(params.id, params.catatanId, actor),
});
