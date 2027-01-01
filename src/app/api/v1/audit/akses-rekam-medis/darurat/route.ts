import { route } from "@/lib/http/route";
import { DaftarDaruratQuery } from "@/lib/schemas/akses/akses";
import { aksesDaruratService } from "@/lib/services/akses/aksesDaruratService";
import { aksesRekamMedisService, clientIp } from "@/lib/services/audit/aksesRekamMedisService";

export const GET = route({
  resource: "audit.akses",
  action: "read",
  scopeKunjungan: false,
  query: DaftarDaruratQuery,
  handler: async ({ query, actor, req }) => {
    const [daftar] = await Promise.all([
      aksesDaruratService.daftar(query),
      aksesRekamMedisService.recordAuditView(actor, null, "jejak-akses:darurat", clientIp(req)),
    ]);
    return daftar;
  },
});
