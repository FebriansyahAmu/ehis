import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { HASIL_JAWABAN } from "@/lib/intensif/jawaban";
import { JawabInput, PermintaanParam } from "@/lib/schemas/intensif/permintaan";
import { permintaanIntensifService } from "@/lib/services/intensif/permintaanIntensifService";

export const GET = route({
  resource: "clinical.intensif",
  action: "read",
  scopeKunjungan: false,
  params: PermintaanParam,
  handler: async ({ params, actor }) => reply(await permintaanIntensifService.state(params.kunjunganId, actor)),
  aksesLog: (_data, { kunjunganId }) => ({ kunjunganId, domain: "permintaan-intensif" }),
});

export const POST = route({
  resource: "clinical.intensif",
  action: "create",
  scopeKunjungan: false,
  params: PermintaanParam,
  body: JawabInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await permintaanIntensifService.jawab(params.kunjunganId, body, actor, idPermintaan(idempotencyKey)), {
      status: 201, message: `Permintaan ${HASIL_JAWABAN[body.jawaban].toLowerCase()}`,
    }),
});
