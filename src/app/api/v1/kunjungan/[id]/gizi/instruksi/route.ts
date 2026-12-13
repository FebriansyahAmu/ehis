// REST: Gizi & Nutrisi — instruksi diet (≈ FHIR NutritionOrder intent=order).
//   POST /api/v1/kunjungan/:id/gizi/instruksi → instruksi baru; yang lama otomatis "diganti" (201)
// RBAC: clinical.rekammedis (create); peran (Dokter/tenaga gizi) ditegakkan di Service.

import { route, reply } from "@/lib/http/route";
import { IdParam, InstruksiDietInput } from "@/lib/schemas/gizi/giziNutrisi";
import { giziNutrisiService } from "@/lib/services/gizi/giziNutrisiService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: InstruksiDietInput,
  handler: async ({ params, body, actor }) =>
    reply(await giziNutrisiService.buatInstruksi(params.id, body, actor), {
      status: 201,
      message: "Instruksi diet tersimpan",
    }),
});
