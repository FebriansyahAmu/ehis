// C-A11 POST /api/v1/eklaim/klaim/:id/inacbg/final {expectedVersion} — kunci hasil INA-CBG
// (`inacbg_grouper_final`). Ditolak bila CBG tidak bisa di-grouping (X…), special CMG belum diputuskan,
// kode IM tersisa (E2101), atau data klaim basi. RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as groupingService from "@/lib/services/eklaim/groupingService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => groupingService.finalInacbg(params.id, body.expectedVersion, actor),
});
