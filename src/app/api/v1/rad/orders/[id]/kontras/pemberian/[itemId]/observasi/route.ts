// REST: POST /api/v1/rad/orders/:id/kontras/pemberian/:itemId/observasi — observasi selesai tanpa reaksi (sekali)
// RBAC ancillary.rad.worklist:update; SDM Assignment & aturan klinis di Service.

import { route, reply } from "@/lib/http/route";
import { KontrasItemParam } from "@/lib/schemas/rad/kontras";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const POST = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: KontrasItemParam,
  handler: async ({ params, actor }) =>
    reply(await kontrasService.tanpaReaksi(params.id, params.itemId, actor), { message: "Observasi tercatat" }),
});
