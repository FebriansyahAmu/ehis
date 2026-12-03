// C-A01 GET /api/v1/eklaim/kandidat — episode JKN ber-SEP terbit yang belum diklaim + kesiapan.
// RBAC eklaim.view:read. Gerbang kesiapan dihitung di server (sama dengan saat buat klaim).

import { route } from "@/lib/http/route";
import { KandidatQuerySchema } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimService from "@/lib/services/eklaim/klaimService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  query: KandidatQuerySchema,
  handler: ({ query, actor }) => klaimService.listKandidat(query, actor),
});
