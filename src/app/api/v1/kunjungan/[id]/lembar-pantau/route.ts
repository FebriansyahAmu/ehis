import { route } from "@/lib/http/route";
import { LembarPantauQuery } from "@/lib/schemas/intensif/pantau";
import { IdParam } from "@/lib/schemas/kunjungan";
import { lembarPantauService } from "@/lib/services/intensif/lembarPantauService";

export const GET = route({
  resource: "clinical.intensif",
  action: "read",
  params: IdParam,
  query: LembarPantauQuery,
  handler: ({ params, query, actor }) => lembarPantauService.lembar(params.id, query, actor),
});
