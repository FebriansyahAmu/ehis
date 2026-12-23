import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { PanggilPasienInput } from "@/lib/schemas/antrean/sesiLoket";
import { sesiFarmasiService } from "@/lib/services/antrean/sesiLoketService";

export const POST = route({
  resource: "antrean.farmasi",
  action: "update",
  params: IdParam,
  body: PanggilPasienInput,
  handler: ({ params, body, actor }) => sesiFarmasiService.panggilPasien(params.id, body, actor),
});
