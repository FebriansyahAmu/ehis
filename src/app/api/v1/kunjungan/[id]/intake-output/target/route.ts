import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { IOTargetInput, IdParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "update",
  params: IdParam,
  body: IOTargetInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await intakeOutputService.setTarget(params.id, body, actor, idPermintaan(idempotencyKey)), {
      message: "Target cairan disimpan",
    }),
});
