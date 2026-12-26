import { route } from "@/lib/http/route";
import { IdParam, TempatObatQuery } from "@/lib/schemas/mar/mar";
import { marService } from "@/lib/services/mar/marService";

export const GET = route({
  resource: "clinical.keperawatan",
  action: "read",
  params: IdParam,
  query: TempatObatQuery,
  handler: ({ params, query, actor }) => marService.listTempat(params.id, query, actor),
});
