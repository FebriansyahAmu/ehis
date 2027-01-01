import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { SimpanRencanaInput } from "@/lib/schemas/intensif/rencanaPantau";
import { IdParam } from "@/lib/schemas/kunjungan";
import { rencanaPantauService } from "@/lib/services/intensif/rencanaPantau/rencanaPantauService";

export const POST = route({
  resource: "clinical.intensif",
  action: "create",
  params: IdParam,
  body: SimpanRencanaInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await rencanaPantauService.simpan(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Rencana pantau disimpan" }),
});
