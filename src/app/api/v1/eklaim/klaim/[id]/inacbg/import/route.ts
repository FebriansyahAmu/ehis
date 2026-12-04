// C-A09 POST /api/v1/eklaim/klaim/:id/inacbg/import {expectedVersion} — salin koding iDRG final ke INA-CBG
// (`idrg_to_inacbg_import`), lalu koding hasil import dibaca balik dari E-Klaim. Kode IM yang tidak berlaku
// ditandai E2101 (diganti lewat C-A10). Hanya dari tahap IdrgFinal. RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as importInacbgService from "@/lib/services/eklaim/importInacbgService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => importInacbgService.importInacbg(params.id, body.expectedVersion, actor),
});
