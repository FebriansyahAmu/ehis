// REST: rekam medis — tab Resep Pasien (order obat per kunjungan → depo Farmasi).
//   GET  /api/v1/kunjungan/:id/resep → daftar order resep kunjungan
//   POST /api/v1/kunjungan/:id/resep → buat 1 order resep (header + items)
// RBAC: clinical.resep (read/create). ABAC careUnit ditegakkan route() (clinical.* + params.id).

import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { IdParam } from "@/lib/schemas/kunjungan";
import { ResepOrderInput } from "@/lib/schemas/resep/resep";
import { resepService } from "@/lib/services/resep/resepService";

export const GET = route({
  resource: "clinical.resep",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await resepService.list(params.id, actor)),
});

export const POST = route({
  resource: "clinical.resep",
  action: "create",
  params: IdParam,
  body: ResepOrderInput,
  handler: async ({ params, body, actor, idempotencyKey }) => {
    const order = await resepService.create(params.id, body, actor, idPermintaan(idempotencyKey));
    return reply(order, { status: 201, message: `Resep ${order.items.length} obat dikirim ke ${order.depoNama}` });
  },
});
