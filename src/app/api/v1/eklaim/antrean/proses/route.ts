// C-A25 POST /api/v1/eklaim/antrean/proses — proses entri yang jatuh tempo sekarang (tanpa menunggu runner).
// RBAC eklaim.kirim:create.

import { route } from "@/lib/http/route";
import * as antrean from "@/lib/services/eklaim/antreanKirimService";

export const POST = route({
  resource: "eklaim.kirim",
  action: "create",
  handler: () => antrean.prosesSekarang(),
});
