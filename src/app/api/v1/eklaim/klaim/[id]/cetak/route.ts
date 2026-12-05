// C-A17 GET /api/v1/eklaim/klaim/:id/cetak — PDF klaim dari E-Klaim (`claim_print`), hanya klaim Final/Terkirim.
// Jawaban = application/pdf (attachment, no-store), bukan envelope JSON; galat tetap envelope JSON.
// Lembar klaim memuat identitas pasien, diagnosa & tarif → dicatat di log akses rekam medis (EG-32, PRD E5).
// RBAC eklaim.view:read.

import { berkas, route } from "@/lib/http/route";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as cetakKlaimService from "@/lib/services/eklaim/cetakKlaimService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  params: KlaimIdParams,
  handler: async ({ params, actor }) => {
    const pdf = await cetakKlaimService.cetakKlaim(params.id, actor);
    return berkas(pdf.isi, { contentType: "application/pdf", namaFile: pdf.namaFile }, { kunjunganId: pdf.kunjunganId, patientId: pdf.patientId });
  },
  aksesLog: (s) => ({ ...s, domain: "eklaim-cetak" }),
});
