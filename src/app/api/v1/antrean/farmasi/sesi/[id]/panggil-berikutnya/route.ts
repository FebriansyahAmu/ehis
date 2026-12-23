import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { sesiFarmasiService } from "@/lib/services/antrean/sesiLoketService";

export const POST = route({
  resource: "antrean.farmasi",
  action: "update",
  params: IdParam,
  handler: ({ params, actor }) => sesiFarmasiService.panggilBerikutnya(params.id, actor),
});
