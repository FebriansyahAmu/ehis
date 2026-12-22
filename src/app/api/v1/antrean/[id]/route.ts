import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { antreanService } from "@/lib/services/antrean/antreanService";

export const GET = route({
  resource: "antrean.antrean",
  action: "read",
  params: IdParam,
  handler: ({ params }) => antreanService.detail(params.id),
});
