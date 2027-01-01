import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { KoreksiObservasiInput, ObservasiParam } from "@/lib/schemas/observation";
import { observationService } from "@/lib/services/observationService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "update",
  params: ObservasiParam,
  body: KoreksiObservasiInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await observationService.koreksi(params.id, params.observasiId, body, actor, idPermintaan(idempotencyKey)), {
      message: body.pengganti ? "Koreksi tersimpan" : "Catatan dibatalkan",
    }),
});
