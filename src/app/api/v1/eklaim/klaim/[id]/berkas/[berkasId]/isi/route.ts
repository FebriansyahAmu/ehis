// C-A26 GET /api/v1/eklaim/klaim/:id/berkas/:berkasId/isi — isi berkas (biner, no-store) untuk pratinjau & unduh.
// Berkas memuat data rekam medis → dicatat di log akses rekam medis (domain eklaim-berkas, PRD E5). RBAC eklaim.view:read.

import { berkas, route } from "@/lib/http/route";
import { BerkasParams } from "@/lib/schemas/eklaim/berkasInput";
import * as berkasService from "@/lib/services/eklaim/berkasService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  params: BerkasParams,
  handler: async ({ params }) => {
    const b = await berkasService.isi(params.id, params.berkasId);
    return berkas(b.isi, { contentType: b.mime, namaFile: b.namaFile }, { kunjunganId: b.kunjunganId, patientId: b.patientId });
  },
  aksesLog: (s) => ({ ...s, domain: "eklaim-berkas" }),
});
