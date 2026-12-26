import { reply, route } from "@/lib/http/route";
import { CariBatchQuery } from "@/lib/schemas/farmasi/lacakBatch";
import { lacakBatchService } from "@/lib/services/farmasi/lacakBatchService";

export const GET = route({
  resource: "ancillary.farmasi.telaah",
  action: "read",
  scopeKunjungan: false,
  query: CariBatchQuery,
  handler: async ({ query }) => reply(await lacakBatchService.cari(query)),
});
