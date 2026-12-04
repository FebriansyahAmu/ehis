// C-A10 PUT /api/v1/eklaim/klaim/:id/koding/inacbg {diagnosa[], prosedur[], expectedVersion} — perbaiki koding
// INA-CBG sesudah import (inacbg_diagnosa_set + inacbg_procedure_set) lalu cerminkan di eklaim.koding. Kode
// IM hasil import yang belum diganti boleh tetap tersimpan (ditandai E2101). PUT: daftar utuh menggantikan
// koding sebelumnya. RBAC eklaim.koding:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, SimpanKodingInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as kodingService from "@/lib/services/eklaim/kodingService";

export const PUT = route({
  resource: "eklaim.koding",
  action: "update",
  params: KlaimIdParams,
  body: SimpanKodingInputSchema,
  handler: ({ params, body, actor }) => kodingService.simpanKodingInacbg(params.id, body, actor),
});
