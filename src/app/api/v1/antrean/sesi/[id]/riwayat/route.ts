import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { sesiLoketService } from "@/lib/services/antrean/sesiLoketService";

export const GET = route({
  resource: "antrean.loket",
  action: "read",
  params: IdParam,
  handler: ({ params }) => sesiLoketService.riwayat(params.id),
});
