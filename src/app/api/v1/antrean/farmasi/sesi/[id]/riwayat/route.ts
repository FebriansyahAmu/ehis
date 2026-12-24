import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { sesiFarmasiService } from "@/lib/services/antrean/sesiLoketService";

export const GET = route({
  resource: "antrean.farmasi",
  action: "read",
  params: IdParam,
  handler: ({ params }) => sesiFarmasiService.riwayat(params.id),
});
