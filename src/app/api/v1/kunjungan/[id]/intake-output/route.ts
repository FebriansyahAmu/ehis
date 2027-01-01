import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { CatatCairanInput, IdParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await intakeOutputService.get(params.id, actor)),
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: CatatCairanInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await intakeOutputService.catat(params.id, body, actor, idPermintaan(idempotencyKey)), {
      status: 201,
      message: "Catatan cairan disimpan",
    }),
});
