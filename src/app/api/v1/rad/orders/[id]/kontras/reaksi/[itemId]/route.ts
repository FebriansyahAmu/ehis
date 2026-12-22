// REST: DELETE /api/v1/rad/orders/:id/kontras/reaksi/:itemId — hapus lunak beserta baris alerginya, alasan wajib, hanya penulis
// RBAC ancillary.rad.worklist:update; SDM Assignment & aturan klinis di Service.

import { route, reply } from "@/lib/http/route";
import { HapusKontrasInput, KontrasItemParam } from "@/lib/schemas/rad/kontras";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const DELETE = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: KontrasItemParam,
  body: HapusKontrasInput,
  handler: async ({ params, body, actor }) =>
    reply(await kontrasService.hapusReaksi(params.id, params.itemId, body, actor), { message: "Catatan reaksi dihapus" }),
});
