import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { FarmasiDispensingInput, FarmasiResepIdParam } from "@/lib/schemas/resep/resep";
import { penyerahanResepService } from "@/lib/services/resep/penyerahanResepService";

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  body: FarmasiDispensingInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await penyerahanResepService.serahkan(params.id, body, actor, idPermintaan(idempotencyKey)), { message: "Obat diserahkan" }),
});
