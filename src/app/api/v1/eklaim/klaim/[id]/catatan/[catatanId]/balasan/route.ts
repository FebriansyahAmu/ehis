// C-A23 POST /api/v1/eklaim/klaim/:id/catatan/:catatanId/balasan — balas komentar. RBAC eklaim.catatan:create.

import { route } from "@/lib/http/route";
import { BalasKomentarSchema, CatatanParams } from "@/lib/schemas/eklaim/berkasInput";
import * as catatan from "@/lib/services/eklaim/catatanService";

export const POST = route({
  resource: "eklaim.catatan",
  action: "create",
  params: CatatanParams,
  body: BalasKomentarSchema,
  handler: ({ params, body, actor }) => catatan.balasKomentar(params.id, params.catatanId, body, actor),
});
