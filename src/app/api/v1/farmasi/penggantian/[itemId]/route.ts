import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { PenggantianInput, PenggantianParams } from "@/lib/schemas/resep/penggantian";
import { penggantianTroliService } from "@/lib/services/resep/penggantianTroliService";

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: PenggantianParams,
  body: PenggantianInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await penggantianTroliService.ganti(params.itemId, body, actor, idPermintaan(idempotencyKey)), { message: "Obat troli diganti" }),
});
