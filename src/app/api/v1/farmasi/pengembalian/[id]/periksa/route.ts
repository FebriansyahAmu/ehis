import { reply, route } from "@/lib/http/route";
import { IdParam, PeriksaPengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";
import { pengembalianService } from "@/lib/services/pengembalian/pengembalianService";

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: IdParam,
  body: PeriksaPengembalianInput,
  handler: async ({ params, body, actor }) =>
    reply(await pengembalianService.periksa(params.id, body, actor), { message: "Pengembalian diterima" }),
});
