import { reply, route } from "@/lib/http/route";
import { BatalCairanInput, ItemParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "update",
  params: ItemParam,
  body: BatalCairanInput,
  handler: async ({ params, body, actor }) =>
    reply(await intakeOutputService.batalkan(params.id, params.itemId, body, actor), { message: "Catatan cairan dibatalkan" }),
});
