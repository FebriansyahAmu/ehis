import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { IdParam, IwlManualInput } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: IwlManualInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await intakeOutputService.setIwl(params.id, body, actor, idPermintaan(idempotencyKey)), {
      message: "IWL disimpan",
    }),
});
