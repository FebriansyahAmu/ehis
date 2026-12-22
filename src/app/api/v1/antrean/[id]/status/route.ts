import { route } from "@/lib/http/route";
import { UbahStatusInput } from "@/lib/schemas/antrean/antrean";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { antreanService } from "@/lib/services/antrean/antreanService";

export const PATCH = route({
  resource: "antrean.antrean",
  action: "update",
  params: IdParam,
  body: UbahStatusInput,
  handler: ({ params, body, actor }) => antreanService.ubahStatus(params.id, body, actor),
});
