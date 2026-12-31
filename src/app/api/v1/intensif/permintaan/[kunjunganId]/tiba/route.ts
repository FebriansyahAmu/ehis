import { reply, route } from "@/lib/http/route";
import { PermintaanParam, TibaInput } from "@/lib/schemas/intensif/permintaan";
import { permintaanIntensifService } from "@/lib/services/intensif/permintaanIntensifService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "update",
  scopeKunjungan: false,
  params: PermintaanParam,
  body: TibaInput,
  handler: async ({ params, body, actor }) =>
    reply(await permintaanIntensifService.tiba(params.kunjunganId, body, actor), { message: "Pasien tercatat tiba" }),
});
