// C-A25 POST /api/v1/eklaim/antrean/:id/ulang — kirim ulang entri ditahan/gagal sekarang (percobaan dari nol,
// status kirim dicek dulu ke E-Klaim). RBAC eklaim.kirim:create.

import { route } from "@/lib/http/route";
import { AntreanIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as antrean from "@/lib/services/eklaim/antreanKirimService";

export const POST = route({
  resource: "eklaim.kirim",
  action: "create",
  params: AntreanIdParams,
  handler: ({ params, actor }) => antrean.ulangEntri(params.id, actor),
});
