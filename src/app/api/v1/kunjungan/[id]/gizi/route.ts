// REST: rekam medis — tab Gizi & Nutrisi (Rawat Inap).
//   GET /api/v1/kunjungan/:id/gizi → { instruksi, asuhan, asupan }
// RBAC: clinical.rekammedis (read). ABAC careUnit ditegakkan route() (clinical.* + params.id).

import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/gizi/giziNutrisi";
import { giziNutrisiService } from "@/lib/services/gizi/giziNutrisiService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await giziNutrisiService.get(params.id, actor)),
});
