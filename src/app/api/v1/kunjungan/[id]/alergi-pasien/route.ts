import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { alergiPasienService } from "@/lib/services/alergi/alergiPasienService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: ({ params }) => alergiPasienService.untukKunjungan(params.id),
});
