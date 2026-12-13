// REST: Gizi & Nutrisi — catatan asuhan gizi PAGT/ADIME (append-only).
//   POST /api/v1/kunjungan/:id/gizi/asuhan (201)
// RBAC: clinical.rekammedis (create); peran (tenaga gizi/Dokter) ditegakkan di Service.

import { route, reply } from "@/lib/http/route";
import { AsuhanGiziInput, IdParam } from "@/lib/schemas/gizi/giziNutrisi";
import { giziNutrisiService } from "@/lib/services/gizi/giziNutrisiService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: AsuhanGiziInput,
  handler: async ({ params, body, actor }) =>
    reply(await giziNutrisiService.tambahAsuhan(params.id, body, actor), {
      status: 201,
      message: "Asuhan gizi tersimpan",
    }),
});
