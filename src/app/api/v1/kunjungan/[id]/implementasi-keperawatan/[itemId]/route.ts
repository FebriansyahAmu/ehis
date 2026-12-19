// REST: rekam medis — tab Keperawatan, sub-tab Implementasi, per catatan.
//   DELETE /api/v1/kunjungan/:id/implementasi-keperawatan/:itemId → hapus lunak (alasan wajib; hanya penulis)
// RBAC: clinical.keperawatan (delete). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { HapusImplementasiInput, ItemParam } from "@/lib/schemas/keperawatan/implementasi";
import { implementasiService } from "@/lib/services/keperawatan/implementasiService";

export const DELETE = route({
  resource: "clinical.keperawatan",
  action: "delete",
  params: ItemParam,
  body: HapusImplementasiInput,
  handler: async ({ params, body, actor }) => {
    await implementasiService.hapus(params.id, params.itemId, body, actor);
    return reply(null, { message: "Catatan implementasi dihapus" });
  },
});
