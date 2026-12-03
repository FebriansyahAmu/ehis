// C-A04 GET    /api/v1/eklaim/klaim/:id — detail klaim (eklaim.view:read)
// C-A18 DELETE /api/v1/eklaim/klaim/:id {alasan, expectedVersion} — hapus klaim tahap Draft:
//       delete_claim di E-Klaim lalu soft-delete; kunjungan kembali jadi kandidat (eklaim.final:update)

import { route } from "@/lib/http/route";
import { HapusKlaimInputSchema, KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as klaimService from "@/lib/services/eklaim/klaimService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  params: KlaimIdParams,
  // Detail memuat diagnosa/prosedur & resume episode → dicatat sebagai akses baca rekam medis (PRD E5).
  aksesLog: (k) => ({ kunjunganId: k.kunjunganId, patientId: k.pasien.id, domain: "eklaim-klaim" }),
  handler: ({ params, actor }) => klaimService.getKlaim(params.id, actor),
});

export const DELETE = route({
  resource: "eklaim.final",
  action: "update",
  params: KlaimIdParams,
  body: HapusKlaimInputSchema,
  handler: async ({ params, body, actor }) => {
    await klaimService.hapusKlaim(params.id, body, actor);
    return { id: params.id };
  },
});
