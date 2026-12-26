import { route, reply } from "@/lib/http/route";
import { HapusKlinisInput, KlinisParam } from "@/lib/schemas/farmasi/klinis";
import { klinisService } from "@/lib/services/farmasi/klinisService";

export const DELETE = route({
  resource: "ancillary.farmasi.telaah",
  action: "update",
  scopeKunjungan: false,
  params: KlinisParam,
  body: HapusKlinisInput,
  handler: async ({ params, body, actor }) => {
    await klinisService.hapus(params.id, params.catatanId, body, actor);
    return reply(null, { message: "Catatan dihapus" });
  },
});
