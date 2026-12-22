import { route } from "@/lib/http/route";
import { TautkanPasienInput } from "@/lib/schemas/antrean/antrean";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { antreanService } from "@/lib/services/antrean/antreanService";

export const PUT = route({
  resource: "antrean.antrean",
  action: "update",
  params: IdParam,
  body: TautkanPasienInput,
  handler: ({ params, body, actor }) => antreanService.tautkanPasien(params.id, body, actor),
});
