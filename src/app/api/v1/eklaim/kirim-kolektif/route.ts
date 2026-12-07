// C-A14 POST /api/v1/eklaim/kirim-kolektif {klaimIds[]} — kirim banyak klaim final lewat antrean (EG-33).
// Hanya membuat entri antrean (klaim yang tidak memenuhi syarat dilewati beserta alasannya); pengiriman
// diproses sesudah jawaban dikirim (after) lalu oleh runner. RBAC eklaim.kirim:create.

import { after } from "next/server";
import { route } from "@/lib/http/route";
import { KirimKolektifInputSchema } from "@/lib/schemas/eklaim/klaimInput";
import * as antrean from "@/lib/services/eklaim/antreanKirimService";

export const POST = route({
  resource: "eklaim.kirim",
  action: "create",
  body: KirimKolektifInputSchema,
  status: 201,
  handler: async ({ body, actor }) => {
    const hasil = await antrean.kirimKolektif(body.klaimIds, actor);
    if (hasil.dimasukkan > 0) {
      after(() => antrean.prosesJatuhTempo(50).catch((e) => console.error("[eklaim-antrean] proses kolektif gagal:", (e as Error).message)));
    }
    return hasil;
  },
});
