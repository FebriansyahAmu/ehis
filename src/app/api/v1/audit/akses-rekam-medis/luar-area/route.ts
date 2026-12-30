import { route } from "@/lib/http/route";
import { LuarAreaQuery } from "@/lib/schemas/audit/aksesRekamMedis";
import { aksesRekamMedisService } from "@/lib/services/audit/aksesRekamMedisService";

export const GET = route({
  resource: "audit.akses",
  action: "read",
  scopeKunjungan: false,
  query: LuarAreaQuery,
  handler: ({ query }) => aksesRekamMedisService.luarArea(query),
});
