import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { PenarikanInput, PenggantianParams } from "@/lib/schemas/resep/penggantian";
import { penggantianTroliService } from "@/lib/services/resep/penggantianTroliService";

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: PenggantianParams,
  body: PenarikanInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await penggantianTroliService.tarik(params.itemId, body, actor, idPermintaan(idempotencyKey)), { message: "Isi troli dibetulkan" }),
});
