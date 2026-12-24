import { route } from "@/lib/http/route";
import { DisplayFarmasiQuery } from "@/lib/schemas/antrean/display";
import { displayService } from "@/lib/services/antrean/displayService";

export const GET = route({
  resource: "antrean.displayfarmasi",
  action: "read",
  query: DisplayFarmasiQuery,
  handler: ({ query }) => displayService.tampilFarmasi(query.pos),
});
