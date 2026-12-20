// REST: /api/v1/farmasi/register-np — laporan bulanan Register Narkotika & Psikotropika.
//   GET ?bulan=YYYY-MM&lokasiId= → rekap SIPNAP per obat (awal·masuk·keluar·penyesuaian·akhir) + kartu stok.
// RBAC: gate ancillary.farmasi.telaah:read (Apoteker) — penunjang berdiri-sendiri, tanpa ABAC kunjungan.

import { route, reply } from "@/lib/http/route";
import { RegisterNarPsiQuery } from "@/lib/schemas/farmasi/registerNarPsi";
import { registerNarPsiService } from "@/lib/services/farmasi/registerNarPsiService";

export const GET = route({
  resource: "ancillary.farmasi.telaah",
  action: "read",
  scopeKunjungan: false,
  query: RegisterNarPsiQuery,
  handler: async ({ query }) => reply(await registerNarPsiService.laporan(query)),
});
