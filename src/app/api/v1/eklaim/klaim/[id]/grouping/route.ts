// C-A07 POST /api/v1/eklaim/klaim/:id/grouping {sistem, stage, pilihan?, expectedVersion} — grouping lewat
// E-Klaim (`grouper`). Stage 1 = jalankan grouper; stage 2 = putuskan opsi top-up stage 1 (kosong = tolak semua).
// Saat ini sistem iDRG; INA-CBG menyusul (langkah 3). RBAC eklaim.grouping:update.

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
