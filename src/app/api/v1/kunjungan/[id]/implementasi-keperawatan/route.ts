// REST: rekam medis — tab Keperawatan, sub-tab Implementasi (tindakan SIKI yang dilaksanakan).
//   GET  /api/v1/kunjungan/:id/implementasi-keperawatan → semua catatan implementasi aktif (terbaru dulu)
//   POST /api/v1/kunjungan/:id/implementasi-keperawatan → catat satu sesi (1 diagnosa, ≥1 tindakan) (201)
// RBAC: clinical.keperawatan (read/create). ABAC careUnit + kunci rekam medis ditegakkan route().

import { idPermintaan } from "@/lib/http/idPermintaan";
import { route, reply } from "@/lib/http/route";
import { CatatImplementasiInput, IdParam } from "@/lib/schemas/keperawatan/implementasi";
import { implementasiService } from "@/lib/services/keperawatan/implementasiService";

export const GET = route({
  resource: "clinical.keperawatan",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await implementasiService.list(params.id, actor)),
});

export const POST = route({
  resource: "clinical.keperawatan",
  action: "create",
  params: IdParam,
  body: CatatImplementasiInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await implementasiService.catat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Implementasi dicatat" }),
});
