// REST: rekam medis — tab Terapi (cairan infus · oksigen · transfusi darah), IGD/RI/RJ.
//   GET  /api/v1/kunjungan/:id/terapi → daftar terapi + catatan pelaksanaan
//   POST /api/v1/kunjungan/:id/terapi → instruksi terapi baru (201)
// RBAC: clinical.tindakan (read/create). ABAC careUnit + kunci rekam medis ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { BuatTerapiInput, IdParam } from "@/lib/schemas/terapi/terapi";
import { terapiService } from "@/lib/services/terapi/terapiService";

export const GET = route({
  resource: "clinical.tindakan",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await terapiService.state(params.id, actor)),
});

export const POST = route({
  resource: "clinical.tindakan",
  action: "create",
  params: IdParam,
  body: BuatTerapiInput,
  handler: async ({ params, body, actor }) =>
    reply(await terapiService.buat(params.id, body, actor), { status: 201, message: "Instruksi terapi disimpan" }),
});
