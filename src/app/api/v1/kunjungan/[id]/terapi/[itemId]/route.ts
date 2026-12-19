// REST: rekam medis — tab Terapi, hapus lunak instruksi (penulis, belum ada catatan, beralasan).
//   DELETE /api/v1/kunjungan/:id/terapi/:itemId   body { alasan }
// RBAC: clinical.tindakan (delete). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { HapusInput, ItemParam } from "@/lib/schemas/terapi/terapi";
import { terapiService } from "@/lib/services/terapi/terapiService";

export const DELETE = route({
  resource: "clinical.tindakan",
  action: "delete",
  params: ItemParam,
  body: HapusInput,
  handler: async ({ params, body, actor }) => {
    await terapiService.hapus(params.id, params.itemId, body, actor);
    return reply(null, { message: "Instruksi terapi dihapus" });
  },
});
