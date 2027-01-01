import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { BatasTerapiParam, PutuskanBatasInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import { batasTerapiService } from "@/lib/services/batasTerapi/batasTerapiService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: BatasTerapiParam,
  handler: ({ params, actor }) => batasTerapiService.state(params.id, actor),
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: BatasTerapiParam,
  body: PutuskanBatasInput,
  allowWhenLocked: true,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await batasTerapiService.putuskan(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Keputusan disimpan" }),
});
