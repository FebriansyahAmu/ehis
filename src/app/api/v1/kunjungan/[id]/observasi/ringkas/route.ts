import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { observationService } from "@/lib/services/observationService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: ({ params }) => observationService.ringkas(params.id),
});
