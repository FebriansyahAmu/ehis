// C-A16 POST /api/v1/eklaim/klaim/:id/tarik — tarik data klaim dari E-Klaim (get_claim_data) dan adopsi
// tahap, hasil grouping, serta status kirim yang diubah langsung di aplikasi E-Klaim (EKL-R11).
// RBAC eklaim.view:read (membaca sumber kebenaran; tidak mengubah isian klaim).

import { route } from "@/lib/http/route";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimSinkron from "@/lib/services/eklaim/klaimSinkronService";

export const POST = route({
  resource: "eklaim.view",
  action: "read",
  params: KlaimIdParams,
  handler: ({ params, actor }) => klaimSinkron.tarikDariEklaim(params.id, actor),
});
