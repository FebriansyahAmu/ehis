// C-A26 POST /api/v1/eklaim/klaim/:id/berkas/tarik-semua — tarik semua dokumen yang tersedia & belum ditarik/berubah.
// Yang gagal dilaporkan per jenis (tidak menggagalkan yang lain). RBAC eklaim.berkas:create.

import { route } from "@/lib/http/route";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as berkasService from "@/lib/services/eklaim/berkasService";

export const POST = route({
  resource: "eklaim.berkas",
  action: "create",
  params: KlaimIdParams,
  handler: ({ params, actor }) => berkasService.tarikSemua(params.id, actor),
});
