// C-A20 POST /api/v1/eklaim/klaim/:id/sitb {nomorRegister, expectedVersion} — validasi No. Register SITB
// (`sitb_validate`) untuk klaim ber-diagnosa TB A15–A19; syarat final klaim (E2066).
// DELETE …/sitb {expectedVersion} — batal validasi (`sitb_invalidate`). Keduanya hanya sebelum final klaim.
// RBAC eklaim.koding:update.

import { route } from "@/lib/http/route";
import { KlaimIdParams, ValidasiSitbInputSchema, VersiInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as sitbService from "@/lib/services/eklaim/sitbService";

export const POST = route({
  resource: "eklaim.koding",
  action: "update",
  params: KlaimIdParams,
  body: ValidasiSitbInputSchema,
  handler: ({ params, body, actor }) => sitbService.validasiSitb(params.id, body, actor),
});

export const DELETE = route({
  resource: "eklaim.koding",
  action: "update",
  params: KlaimIdParams,
  body: VersiInputSchema,
  handler: ({ params, body, actor }) => sitbService.batalSitb(params.id, body.expectedVersion, actor),
});
