// C-A24 GET /api/v1/eklaim/periode — ringkasan per bulan layanan (bulan berjalan + 6 bulan sebelumnya):
// belum diklaim, klaim per tahap & status BPJS, batas ajuan. RBAC eklaim.view:read. Tanpa PII.

import { route } from "@/lib/http/route";
import * as periodeService from "@/lib/services/eklaim/periodeService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  handler: () => periodeService.ringkas(),
});
