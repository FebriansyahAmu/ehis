import { reply, route } from "@/lib/http/route";
import { PenerimaBatchQuery } from "@/lib/schemas/farmasi/lacakBatch";
import { lacakBatchService } from "@/lib/services/farmasi/lacakBatchService";

export const GET = route({
  resource: "ancillary.farmasi.telaah",
  action: "read",
  scopeKunjungan: false,
  query: PenerimaBatchQuery,
  handler: async ({ query }) => reply(await lacakBatchService.penerima(query)),
  aksesDaftar: ({ penerima }) => ({ domain: "lacak-batch", kunjunganIds: penerima.map((p) => p.kunjunganId) }),
});
