import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { CatatanKlinisInput } from "@/lib/schemas/farmasi/klinis";
import { FarmasiResepIdParam } from "@/lib/schemas/resep/resep";
import { klinisService } from "@/lib/services/farmasi/klinisService";

export const GET = route({
  resource: "ancillary.farmasi.telaah",
  action: "read",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  handler: ({ params, actor }) => klinisService.muat(params.id, actor),
  aksesLog: ({ kunjunganId }) => ({ kunjunganId }),
});

export const POST = route({
  resource: "ancillary.farmasi.telaah",
  action: "update",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  body: CatatanKlinisInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await klinisService.buat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Catatan tersimpan" }),
});
