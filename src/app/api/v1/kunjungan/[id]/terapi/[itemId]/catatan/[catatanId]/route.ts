// REST: rekam medis — tab Terapi, hapus lunak catatan pelaksanaan TERAKHIR (penulis, beralasan).
//   DELETE /api/v1/kunjungan/:id/terapi/:itemId/catatan/:catatanId   body { alasan }
// RBAC: clinical.tindakan (update). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { CatatanParam, HapusInput } from "@/lib/schemas/terapi/terapi";
import { terapiService } from "@/lib/services/terapi/terapiService";

export const DELETE = route({
  resource: "clinical.tindakan",
  action: "update",
  params: CatatanParam,
  body: HapusInput,
  handler: async ({ params, body, actor }) =>
    reply(await terapiService.hapusCatatan(params.id, params.itemId, params.catatanId, body, actor), { message: "Catatan terapi dihapus" }),
});
