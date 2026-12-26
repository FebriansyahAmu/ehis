import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/mar/mar";
import { marService } from "@/lib/services/mar/marService";

export const GET = route({
  resource: "clinical.keperawatan",
  action: "read",
  params: IdParam,
  handler: ({ params, actor }) => marService.listVerifikator(params.id, actor),
});
