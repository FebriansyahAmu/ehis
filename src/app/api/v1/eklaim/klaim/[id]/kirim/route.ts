// C-A13 POST /api/v1/eklaim/klaim/:id/kirim {expectedVersion} — kirim individual (send_claim_individual)
// ke pusat data Kemenkes & BPJS. Wajib tahap Final & data tidak basi. RBAC eklaim.kirim:create.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimSinkron from "@/lib/services/eklaim/klaimSinkronService";

export const POST = route({
  resource: "eklaim.kirim",
  action: "create",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => klaimSinkron.kirimKlaim(params.id, body.expectedVersion, actor),
});
