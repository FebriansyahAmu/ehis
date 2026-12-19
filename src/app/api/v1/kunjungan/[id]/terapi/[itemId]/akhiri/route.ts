// REST: rekam medis — tab Terapi, akhiri terapi (Selesai / Dihentikan, sekali).
//   POST /api/v1/kunjungan/:id/terapi/:itemId/akhiri
// RBAC: clinical.tindakan (update). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { AkhiriTerapiInput, ItemParam } from "@/lib/schemas/terapi/terapi";
import { terapiService } from "@/lib/services/terapi/terapiService";

export const POST = route({
  resource: "clinical.tindakan",
  action: "update",
  params: ItemParam,
  body: AkhiriTerapiInput,
  handler: async ({ params, body, actor }) =>
    reply(await terapiService.akhiri(params.id, params.itemId, body, actor), { message: "Terapi diakhiri" }),
});
