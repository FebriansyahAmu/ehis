// REST: POST /api/v1/rad/orders/:id/verifikasi — verifikasi identitas pasien (SKP 1, minimal 2 penanda)
// sebelum pemeriksaan. Stamp sekali; order "Menunggu" sekaligus diterima. RBAC ancillary.rad.worklist:update
// (radiografer & radiolog), lintas-kunjungan → scopeKunjungan:false. SDM Assignment ditegakkan di Service.

import { route, reply } from "@/lib/http/route";
import { RadOrderIdParam, VerifikasiIdentitasInput } from "@/lib/schemas/rad/radOrder";
import { radOrderService } from "@/lib/services/rad/radOrderService";

export const POST = route({
  resource: "ancillary.rad.worklist",
  action: "update",
  scopeKunjungan: false,
  params: RadOrderIdParam,
  body: VerifikasiIdentitasInput,
  handler: async ({ params, body, actor }) =>
    reply(await radOrderService.verifikasiIdentitas(params.id, body, actor), { message: "Identitas pasien terverifikasi" }),
});
