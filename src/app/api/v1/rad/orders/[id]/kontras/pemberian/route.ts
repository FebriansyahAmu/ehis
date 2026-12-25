// REST: POST /api/v1/rad/orders/:id/kontras/pemberian — catat zat kontras yang diberikan
// RBAC ancillary.rad.worklist:update; SDM Assignment & aturan klinis di Service.

import { idPermintaan } from "@/lib/http/idPermintaan";
import { route, reply } from "@/lib/http/route";
import { PemberianKontrasInput } from "@/lib/schemas/rad/kontras";
import { RadOrderIdParam } from "@/lib/schemas/rad/radOrder";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const POST = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: RadOrderIdParam,
  body: PemberianKontrasInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await kontrasService.catatPemberian(params.id, body, actor, idPermintaan(idempotencyKey)), { message: "Pemberian kontras tercatat" }),
});
