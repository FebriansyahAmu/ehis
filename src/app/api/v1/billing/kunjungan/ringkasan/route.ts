import { route } from "@/lib/http/route";
import { RingkasanTagihanQuery } from "@/lib/schemas/billing/cariTagihan";
import { cariTagihanService } from "@/lib/services/billing/cariTagihanService";

export const GET = route({
  resource: "billing.invoice",
  action: "read",
  query: RingkasanTagihanQuery,
  handler: ({ query }) => cariTagihanService.ringkas(query),
});
