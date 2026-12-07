// C-A13 POST /api/v1/eklaim/klaim/:id/kirim {expectedVersion} — kirim individual (send_claim_individual)
// ke pusat data Kemenkes & BPJS lewat antrean kirim (EG-33): dicoba langsung; gagal transport/E2029 →
// tetap 200 dengan `kirim.status = "antre"` dan diulang otomatis. Wajib tahap Final & data tidak basi.
// RBAC eklaim.kirim:create.

import { route } from "@/lib/http/route";
import { KlaimIdParams, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as antrean from "@/lib/services/eklaim/antreanKirimService";

export const POST = route({
  resource: "eklaim.kirim",
  action: "create",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => antrean.kirimIndividual(params.id, body.expectedVersion, actor),
});
