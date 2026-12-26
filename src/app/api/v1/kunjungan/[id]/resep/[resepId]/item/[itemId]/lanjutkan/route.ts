import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { HentiObatParams, LanjutObatInput } from "@/lib/schemas/resep/resep";
import { instruksiObatService } from "@/lib/services/resep/instruksiObatService";

export const POST = route({
  resource: "clinical.resep",
  action: "update",
  params: HentiObatParams,
  body: LanjutObatInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await instruksiObatService.lanjutkan(params, body, actor, idPermintaan(idempotencyKey)), { message: "Obat dilanjutkan" }),
});
