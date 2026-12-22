import { paginated, route } from "@/lib/http/route";
import { DaftarAntreanQuery } from "@/lib/schemas/antrean/antrean";
import { antreanService } from "@/lib/services/antrean/antreanService";

export const GET = route({
  resource: "antrean.antrean",
  action: "read",
  query: DaftarAntreanQuery,
  handler: async ({ query }) => {
    const { items, cursor } = await antreanService.list(query);
    return paginated(items, { cursor });
  },
});
