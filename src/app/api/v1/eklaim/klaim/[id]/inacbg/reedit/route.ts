// C-A11 POST /api/v1/eklaim/klaim/:id/inacbg/reedit {expectedVersion} — buka kunci INA-CBG
// (`inacbg_grouper_reedit`). Hasil grouping tetap ada → tahap InacbgGrouped. Ditolak sesudah final klaim.
// RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as groupingService from "@/lib/services/eklaim/groupingService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => groupingService.reeditInacbg(params.id, body.expectedVersion, actor),
});
