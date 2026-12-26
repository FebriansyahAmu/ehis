import { route } from "@/lib/http/route";
import { HapusKlinisInput, LanjutanParam } from "@/lib/schemas/farmasi/klinis";
import { klinisService } from "@/lib/services/farmasi/klinisService";

export const DELETE = route({
  resource: "ancillary.farmasi.telaah",
  action: "update",
  scopeKunjungan: false,
  params: LanjutanParam,
  body: HapusKlinisInput,
  handler: ({ params, body, actor }) => klinisService.hapusLanjutan(params.id, params.catatanId, params.lanjutanId, body, actor),
});
