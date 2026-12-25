// REST: POST /api/v1/rad/orders/:id/kontras/reaksi — catat reaksi (kejadian atau riwayat)
// RBAC ancillary.rad.worklist:update; SDM Assignment & aturan klinis di Service.

import { idPermintaan } from "@/lib/http/idPermintaan";
import { route, reply } from "@/lib/http/route";
import { ReaksiKontrasInput } from "@/lib/schemas/rad/kontras";
import { RadOrderIdParam } from "@/lib/schemas/rad/radOrder";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const POST = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: RadOrderIdParam,
  body: ReaksiKontrasInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await kontrasService.catatReaksi(params.id, body, actor, idPermintaan(idempotencyKey)), { message: "Reaksi kontras tercatat" }),
});
