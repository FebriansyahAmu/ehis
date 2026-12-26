import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { fungsiGinjalService } from "@/lib/services/ginjal/fungsiGinjalService";

export const GET = route({
  resource: "clinical.resep",
  action: "read",
  params: IdParam,
  handler: ({ params }) => fungsiGinjalService.untukKunjungan(params.id),
});
