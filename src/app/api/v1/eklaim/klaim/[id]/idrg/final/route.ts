// C-A08 POST /api/v1/eklaim/klaim/:id/idrg/final {expectedVersion} — kunci hasil iDRG (`idrg_grouper_final`).
// Ditolak bila hasil tidak bisa di-grouping (36…), opsi top-up belum diputuskan, atau data klaim basi.
// RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as groupingService from "@/lib/services/eklaim/groupingService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => groupingService.finalIdrg(params.id, body.expectedVersion, actor),
});
