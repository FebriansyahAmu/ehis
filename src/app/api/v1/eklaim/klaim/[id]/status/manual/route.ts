// C-A15 (manual) POST /api/v1/eklaim/klaim/:id/status/manual {status, keterangan, expectedVersion} —
// catat status verifikasi BPJS dari hasil verifikator; riwayat tersimpan (EKL-FR-G1). RBAC eklaim.monitor:update.

import { route } from "@/lib/http/route";
import { CatatStatusBpjsInputSchema, KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimSinkron from "@/lib/services/eklaim/klaimSinkronService";

export const POST = route({
  resource: "eklaim.monitor",
  action: "update",
  params: KlaimIdParams,
  body: CatatStatusBpjsInputSchema,
  handler: ({ params, body, actor }) => klaimSinkron.catatStatusBpjs(params.id, body, actor),
});
