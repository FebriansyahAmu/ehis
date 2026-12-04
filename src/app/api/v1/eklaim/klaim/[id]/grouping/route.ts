// C-A07 POST /api/v1/eklaim/klaim/:id/grouping {sistem, stage, pilihan?, expectedVersion} — grouping lewat
// E-Klaim (`grouper`) iDRG atau INA-CBG. Stage 1 = jalankan grouper; stage 2 = putuskan opsi stage 1 (top-up iDRG /
// special CMG INA-CBG; kosong = tolak semua). RBAC eklaim.grouping:update.

import { route } from "@/lib/http/route";
import { GroupingInputSchema, KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as groupingService from "@/lib/services/eklaim/groupingService";

export const POST = route({
  resource: "eklaim.grouping",
  action: "update",
  params: KlaimIdParams,
  body: GroupingInputSchema,
  handler: ({ params, body, actor }) => groupingService.groupingKlaim(params.id, body, actor),
});
