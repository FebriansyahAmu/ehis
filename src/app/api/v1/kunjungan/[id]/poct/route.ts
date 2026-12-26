import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { IdParam } from "@/lib/schemas/kunjungan";
import { PoctInput } from "@/lib/schemas/lab/poct";
import { poctService } from "@/lib/services/lab/poctService";

export const GET = route({
  resource: "clinical.tindakan",
  action: "read",
  params: IdParam,
  handler: ({ params, actor }) => poctService.muat(params.id, actor),
});

export const POST = route({
  resource: "clinical.tindakan",
  action: "create",
  params: IdParam,
  body: PoctInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await poctService.catat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Hasil POCT tersimpan" }),
});
