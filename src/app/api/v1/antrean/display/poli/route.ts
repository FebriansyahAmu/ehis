import { route } from "@/lib/http/route";
import { DisplayPoliQuery } from "@/lib/schemas/antrean/display";
import { displayService } from "@/lib/services/antrean/displayService";

export const GET = route({
  resource: "antrean.displaypoli",
  action: "read",
  query: DisplayPoliQuery,
  handler: ({ query }) => displayService.tampilPoli(query.poli),
});
