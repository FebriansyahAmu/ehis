// REST: rekam medis — tab Ventilator, per catatan.
//   PATCH  /api/v1/kunjungan/:id/ventilator/:itemId → koreksi (ber-versi, alasan wajib)
//   DELETE /api/v1/kunjungan/:id/ventilator/:itemId → hapus lunak (alasan wajib)
// RBAC: clinical.keperawatan (update/delete). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { HapusVentilasiInput, ItemParam, KoreksiVentilasiInput } from "@/lib/schemas/ventilasi/ventilasi";
import { ventilasiService } from "@/lib/services/ventilasi/ventilasiService";

export const PATCH = route({
  resource: "clinical.keperawatan",
  action: "update",
  params: ItemParam,
  body: KoreksiVentilasiInput,
  handler: async ({ params, body, actor }) =>
    reply(await ventilasiService.koreksi(params.id, params.itemId, body, actor), { message: "Catatan ventilator dikoreksi" }),
});

export const DELETE = route({
  resource: "clinical.keperawatan",
  action: "delete",
  params: ItemParam,
  body: HapusVentilasiInput,
  handler: async ({ params, body, actor }) => {
    await ventilasiService.hapus(params.id, params.itemId, body, actor);
    return reply(null, { message: "Catatan ventilator dihapus" });
  },
});
