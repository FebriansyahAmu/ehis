import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { IOEntryInput, IdParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params }) => reply(await intakeOutputService.get(params.id)),
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: IOEntryInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await intakeOutputService.addEntry(params.id, body, actor, idPermintaan(idempotencyKey)), {
      status: 201,
      message: "Catatan cairan disimpan",
    }),
});
