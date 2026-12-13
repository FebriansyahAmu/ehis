// REST: Gizi & Nutrisi — hentikan instruksi diet yang berlaku (stamp sekali + alasan).
//   POST /api/v1/kunjungan/:id/gizi/instruksi/:itemId/hentikan
// RBAC: clinical.rekammedis (update); peran (Dokter/tenaga gizi) ditegakkan di Service.

import { route, reply } from "@/lib/http/route";
import { HentikanInput, ItemParam } from "@/lib/schemas/gizi/giziNutrisi";
import { giziNutrisiService } from "@/lib/services/gizi/giziNutrisiService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "update",
  params: ItemParam,
  body: HentikanInput,
  handler: async ({ params, body, actor }) =>
    reply(await giziNutrisiService.hentikanInstruksi(params.id, params.itemId, body, actor), {
      message: "Instruksi diet dihentikan",
    }),
});
