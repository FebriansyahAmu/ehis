// REST: rekam medis — tab Ventilator (log pemakaian ventilator, IGD/RI/ICU; EG-10).
//   GET  /api/v1/kunjungan/:id/ventilator → daftar catatan aktif + status kunjungan
//   POST /api/v1/kunjungan/:id/ventilator → mulai pemakaian (201)
// RBAC: clinical.keperawatan (read/create). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { IdParam, MulaiVentilasiInput } from "@/lib/schemas/ventilasi/ventilasi";
import { ventilasiService } from "@/lib/services/ventilasi/ventilasiService";

export const GET = route({
  resource: "clinical.keperawatan",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await ventilasiService.state(params.id, actor)),
});

export const POST = route({
  resource: "clinical.keperawatan",
  action: "create",
  params: IdParam,
  body: MulaiVentilasiInput,
  handler: async ({ params, body, actor }) =>
    reply(await ventilasiService.mulai(params.id, body, actor), { status: 201, message: "Ventilator dicatat mulai" }),
});
