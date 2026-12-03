// C-A05 POST /api/v1/eklaim/klaim/:id/data {expectedVersion} — kirim ulang data klaim (set_claim_data)
// dari sumber EHIS terkini; membersihkan penanda basi. RBAC eklaim.koding:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimSinkron from "@/lib/services/eklaim/klaimSinkronService";

export const POST = route({
  resource: "eklaim.koding",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => klaimSinkron.kirimUlangData(params.id, body.expectedVersion, actor),
});
