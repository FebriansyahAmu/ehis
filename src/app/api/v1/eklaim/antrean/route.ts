// C-A25 GET /api/v1/eklaim/antrean — konsol antrean kirim (EG-33): jumlah per status, entri aktif & ditahan
// + yang selesai 24 jam terakhir, status runner & sirkuit konektor. RBAC eklaim.view:read.

import { route } from "@/lib/http/route";
import * as antrean from "@/lib/services/eklaim/antreanKirimService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  handler: () => antrean.getAntrean(),
});
