import { route } from "@/lib/http/route";
import { KlinisParam } from "@/lib/schemas/farmasi/klinis";
import { klinisService } from "@/lib/services/farmasi/klinisService";

export const GET = route({
  resource: "ancillary.farmasi.telaah",
  action: "read",
  scopeKunjungan: false,
  params: KlinisParam,
  handler: ({ params }) => klinisService.hasilTerbaru(params.id, params.catatanId),
  aksesLog: ({ kunjunganId }) => ({ kunjunganId }),
});
