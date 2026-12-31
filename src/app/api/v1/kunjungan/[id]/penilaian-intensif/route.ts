import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { PenilaianParam, SimpanPenilaianInput } from "@/lib/schemas/intensif/penilaian";
import { penilaianIntensifService } from "@/lib/services/intensif/penilaianIntensifService";

export const GET = route({
  resource: "clinical.intensif",
  action: "read",
  params: PenilaianParam,
  handler: ({ params, actor }) => penilaianIntensifService.state(params.id, actor),
});

export const POST = route({
  resource: "clinical.intensif",
  action: "create",
  params: PenilaianParam,
  body: SimpanPenilaianInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await penilaianIntensifService.simpan(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Penilaian disimpan" }),
});
