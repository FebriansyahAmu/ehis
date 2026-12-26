import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/mar/mar";
import { InstruksiObatInput } from "@/lib/schemas/resep/resep";
import { instruksiObatService } from "@/lib/services/resep/instruksiObatService";

export const POST = route({
  resource: "clinical.keperawatan",
  action: "create",
  params: IdParam,
  body: InstruksiObatInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await instruksiObatService.catat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Instruksi dokter dicatat" }),
});
