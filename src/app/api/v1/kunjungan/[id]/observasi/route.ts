import { idPermintaan } from "@/lib/http/idPermintaan";
import { paginated, reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { DaftarObservasiQuery, ObservationInput } from "@/lib/schemas/observation";
import { observationService } from "@/lib/services/observationService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  query: DaftarObservasiQuery,
  handler: async ({ params, query }) => {
    const { items, cursor } = await observationService.daftar(params.id, query);
    return paginated(items, { cursor });
  },
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: ObservationInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await observationService.record(params.id, body, actor, idPermintaan(idempotencyKey)), {
      status: 201,
      message: "Tanda vital tersimpan",
    }),
});
