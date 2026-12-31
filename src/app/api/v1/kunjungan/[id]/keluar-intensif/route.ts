import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { PutuskanKeluarInput } from "@/lib/schemas/intensif/keluar";
import { PenilaianParam } from "@/lib/schemas/intensif/penilaian";
import { keluarIntensifService } from "@/lib/services/intensif/keluarIntensifService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: PenilaianParam,
  handler: ({ params, actor }) => keluarIntensifService.state(params.id, actor),
});

export const POST = route({
  resource: "clinical.intensif",
  action: "create",
  params: PenilaianParam,
  body: PutuskanKeluarInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await keluarIntensifService.putuskan(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Keputusan disimpan" }),
});
