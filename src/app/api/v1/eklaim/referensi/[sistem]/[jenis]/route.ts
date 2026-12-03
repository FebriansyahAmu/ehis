// C-A19 GET /api/v1/eklaim/referensi/:sistem/:jenis?q= — cari kode di referensi E-Klaim:
//   idrg   × dx/px → search_diagnosis_inagrouper / search_procedures_inagrouper (ICD-10-IM / ICD-9-CM-IM)
//   inacbg × dx/px → search_diagnosis / search_procedures (ICD-10 2010 / ICD-9-CM 2010)
// Hasil dicache 24 jam di server (referensiService). RBAC eklaim.koding:read.

import { route } from "@/lib/http/route";
import { ReferensiParams, ReferensiQuerySchema } from "@/lib/schemas/eklaim/klaimInput";
import * as referensiService from "@/lib/services/eklaim/referensiService";

export const GET = route({
  resource: "eklaim.koding",
  action: "read",
  params: ReferensiParams,
  query: ReferensiQuerySchema,
  handler: ({ params, query, actor }) => referensiService.cariKode({ sistem: params.sistem, jenis: params.jenis, q: query.q }, actor),
});
