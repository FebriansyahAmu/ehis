// C-A06 PUT /api/v1/eklaim/klaim/:id/koding/idrg {diagnosa[], prosedur[], expectedVersion} — simpan koding
// iDRG ke E-Klaim (idrg_diagnosa_set + idrg_procedure_set) lalu cerminkan di eklaim.koding. Urutan array =
// urutan kirim (diagnosa pertama = diagnosa utama). PUT: daftar utuh menggantikan koding sebelumnya.
// RBAC eklaim.koding:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, SimpanKodingInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as kodingService from "@/lib/services/eklaim/kodingService";

export const PUT = route({
  resource: "eklaim.koding",
  action: "update",
  params: KlaimIdParams,
  body: SimpanKodingInputSchema,
  handler: ({ params, body, actor }) => kodingService.simpanKodingIdrg(params.id, body, actor),
});
