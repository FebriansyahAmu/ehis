// C-A12 POST /api/v1/eklaim/klaim/:id/reedit {expectedVersion} — buka final klaim (`reedit_claim`) sebelum
// terkirim. Sesudah terkirim E-Klaim menolak (E2039). RBAC eklaim.final:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as finalKlaimService from "@/lib/services/eklaim/finalKlaimService";

export const POST = route({
  resource: "eklaim.final",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => finalKlaimService.reeditKlaim(params.id, body.expectedVersion, actor),
});
