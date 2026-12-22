import { route } from "@/lib/http/route";
import { DisplayQuery } from "@/lib/schemas/antrean/display";
import { displayService } from "@/lib/services/antrean/displayService";

export const GET = route({
  resource: "antrean.display",
  action: "read",
  query: DisplayQuery,
  handler: ({ query }) => displayService.tampil(query),
});
