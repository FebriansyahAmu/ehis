import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { SahkanLembarInput } from "@/lib/schemas/intensif/pengesahan";
import { IdParam } from "@/lib/schemas/kunjungan";
import { pengesahanPantauService } from "@/lib/services/intensif/pengesahan/pengesahanPantauService";

export const POST = route({
  resource: "clinical.intensif",
  action: "create",
  params: IdParam,
  body: SahkanLembarInput,
  allowWhenLocked: true,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await pengesahanPantauService.sahkan(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Lembar pantau disahkan" }),
});
