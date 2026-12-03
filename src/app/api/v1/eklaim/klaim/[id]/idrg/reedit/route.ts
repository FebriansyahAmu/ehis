// C-A08 POST /api/v1/eklaim/klaim/:id/idrg/reedit {expectedVersion} — buka kunci iDRG (`idrg_grouper_reedit`).
// Hasil grouping tetap, koding & hasil INA-CBG gugur. Ditolak bila klaim sudah final. RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as groupingService from "@/lib/services/eklaim/groupingService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => groupingService.reeditIdrg(params.id, body.expectedVersion, actor),
});
