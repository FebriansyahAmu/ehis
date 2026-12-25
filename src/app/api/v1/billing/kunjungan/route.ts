import { paginated, route } from "@/lib/http/route";
import { CariTagihanQuery } from "@/lib/schemas/billing/cariTagihan";
import { cariTagihanService } from "@/lib/services/billing/cariTagihanService";

export const GET = route({
  resource: "billing.invoice",
  action: "read",
  query: CariTagihanQuery,
  handler: async ({ query }) => {
    const { items, cursor } = await cariTagihanService.cari(query);
    return paginated(items, { cursor });
  },
});
