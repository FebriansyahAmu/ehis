import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { sesiLoketService } from "@/lib/services/antrean/sesiLoketService";

export const POST = route({
  resource: "antrean.antrean",
  action: "update",
  params: IdParam,
  handler: ({ params, actor }) => sesiLoketService.panggilBerikutnya(params.id, actor),
});
