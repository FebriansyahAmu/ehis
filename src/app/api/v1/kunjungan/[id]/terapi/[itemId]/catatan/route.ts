// REST: rekam medis — tab Terapi, catatan pelaksanaan (Mulai/Observasi/Ubah/Reaksi/Lepas, append).
//   POST /api/v1/kunjungan/:id/terapi/:itemId/catatan
// RBAC: clinical.tindakan (update). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { CatatTerapiInput, ItemParam } from "@/lib/schemas/terapi/terapi";
import { terapiService } from "@/lib/services/terapi/terapiService";

export const POST = route({
  resource: "clinical.tindakan",
  action: "update",
  params: ItemParam,
  body: CatatTerapiInput,
  handler: async ({ params, body, actor }) =>
    reply(await terapiService.catat(params.id, params.itemId, body, actor), { status: 201, message: "Catatan terapi disimpan" }),
});
