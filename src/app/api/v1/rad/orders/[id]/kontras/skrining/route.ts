// REST: POST /api/v1/rad/orders/:id/kontras/skrining — simpan skrining + keputusan (append-only)
// RBAC ancillary.rad.worklist:update; SDM Assignment & aturan klinis di Service.

import { route, reply } from "@/lib/http/route";
import { SkriningKontrasInput } from "@/lib/schemas/rad/kontras";
import { RadOrderIdParam } from "@/lib/schemas/rad/radOrder";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const POST = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: RadOrderIdParam,
  body: SkriningKontrasInput,
  handler: async ({ params, body, actor }) =>
    reply(await kontrasService.simpanSkrining(params.id, body, actor), { message: "Skrining kontras tersimpan" }),
});
