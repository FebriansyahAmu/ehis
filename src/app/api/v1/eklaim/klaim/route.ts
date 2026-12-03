// C-A02 GET  /api/v1/eklaim/klaim — worklist klaim (eklaim.view:read)
// C-A03 POST /api/v1/eklaim/klaim {kunjunganId} — buat klaim: new_claim → set_claim_data (eklaim.koding:create)

import { route } from "@/lib/http/route";
import { BuatKlaimInput, KlaimListQuerySchema } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimService from "@/lib/services/eklaim/klaimService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  query: KlaimListQuerySchema,
  handler: ({ query }) => klaimService.listKlaim(query),
});

export const POST = route({
  resource: "eklaim.koding",
  action: "create",
  body: BuatKlaimInput,
  status: 201,
  handler: ({ body, actor }) => klaimService.buatKlaim(body.kunjunganId, actor),
});
