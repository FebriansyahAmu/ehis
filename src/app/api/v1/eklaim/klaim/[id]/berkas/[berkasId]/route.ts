// C-A26 /api/v1/eklaim/klaim/:id/berkas/:berkasId
//   PATCH  → ubah keterangan (semua berkas) / jenis (unggahan saja). RBAC eklaim.berkas:update.
//   DELETE → hapus berkas (ditolak bila klaim sudah terkirim). RBAC eklaim.berkas:delete.

import { route } from "@/lib/http/route";
import { BerkasParams, UbahBerkasSchema } from "@/lib/schemas/eklaim/berkasInput";
import * as berkasService from "@/lib/services/eklaim/berkasService";

export const PATCH = route({
  resource: "eklaim.berkas",
  action: "update",
  params: BerkasParams,
  body: UbahBerkasSchema,
  handler: ({ params, body, actor }) => berkasService.ubah(params.id, params.berkasId, body, actor),
});

export const DELETE = route({
  resource: "eklaim.berkas",
  action: "delete",
  params: BerkasParams,
  handler: ({ params, actor }) => berkasService.hapus(params.id, params.berkasId, actor),
});
