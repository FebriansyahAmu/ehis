// C-A12 POST /api/v1/eklaim/klaim/:id/final {expectedVersion} — final klaim (`claim_final`) oleh verifikator.
// Hanya dari INA-CBG final; gerbang kepatuhan (EKL-R14) & deteksi basi dihitung ulang di server.
// RBAC eklaim.final:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as finalKlaimService from "@/lib/services/eklaim/finalKlaimService";

export const POST = route({
  resource: "eklaim.final",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => finalKlaimService.finalKlaim(params.id, body.expectedVersion, actor),
});
