import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { KlinisParam, LanjutanKlinisInput } from "@/lib/schemas/farmasi/klinis";
import { klinisService } from "@/lib/services/farmasi/klinisService";

export const POST = route({
  resource: "ancillary.farmasi.telaah",
  action: "update",
  scopeKunjungan: false,
  params: KlinisParam,
  body: LanjutanKlinisInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await klinisService.lanjut(params.id, params.catatanId, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Tindak lanjut tersimpan" }),
});
