// C-A26 POST /api/v1/eklaim/klaim/:id/berkas/tarik — susun berkas dari RME (atau PDF klaim E-Klaim) untuk satu jenis.
// Tarik ulang memperbarui isi (versi naik), keterangan dipertahankan. RBAC eklaim.berkas:create.

import { route } from "@/lib/http/route";
import { TarikBerkasSchema } from "@/lib/schemas/eklaim/berkasInput";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as berkasService from "@/lib/services/eklaim/berkasService";

export const POST = route({
  resource: "eklaim.berkas",
  action: "create",
  params: KlaimIdParams,
  body: TarikBerkasSchema,
  handler: ({ params, body, actor }) => berkasService.tarik(params.id, body.jenis, actor),
});
