// REST: rekam medis — tab CPPT, co-sign DPJP (SKP 2 · SNARS).
//   POST /api/v1/kunjungan/:id/cppt/:itemId/verify → verifikasi catatan

import { route, reply } from "@/lib/http/route";
import { CpptItemParam, CpptVerifikasiInput } from "@/lib/schemas/cppt/cppt";
import { cpptService } from "@/lib/services/cppt/cpptService";

export const POST = route({
  resource: "clinical.cppt",
  action: "update",
  params: CpptItemParam,
  body: CpptVerifikasiInput,
  jalurTambahan: ["pernah_merawat", "penerima"],
  handler: async ({ params, body, actor }) =>
    reply(await cpptService.verify(params.id, params.itemId, body, actor), {
      message: "Catatan diverifikasi",
    }),
});
