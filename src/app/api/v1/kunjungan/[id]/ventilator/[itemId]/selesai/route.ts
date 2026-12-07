// REST: rekam medis — tab Ventilator, catat selesai pemakaian (sekali).
//   POST /api/v1/kunjungan/:id/ventilator/:itemId/selesai
// RBAC: clinical.keperawatan (update). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { ItemParam, SelesaiVentilasiInput } from "@/lib/schemas/ventilasi/ventilasi";
import { ventilasiService } from "@/lib/services/ventilasi/ventilasiService";

export const POST = route({
  resource: "clinical.keperawatan",
  action: "update",
  params: ItemParam,
  body: SelesaiVentilasiInput,
  handler: async ({ params, body, actor }) =>
    reply(await ventilasiService.selesai(params.id, params.itemId, body, actor), { message: "Ventilator dicatat selesai" }),
});
