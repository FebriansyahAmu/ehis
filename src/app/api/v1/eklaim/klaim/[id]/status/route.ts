// C-A15 POST /api/v1/eklaim/klaim/:id/status {expectedVersion} — segarkan status verifikasi BPJS lewat
// get_claim_status (butuh cons-id BPJS terpasang di E-Klaim). RBAC eklaim.monitor:read.
// Input manual (EKL-FR-G1) = POST ./manual.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimSinkron from "@/lib/services/eklaim/klaimSinkronService";

export const POST = route({
  resource: "eklaim.monitor",
  action: "read",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => klaimSinkron.segarkanStatusBpjs(params.id, body.expectedVersion, actor),
});
