// REST: GET /api/v1/kunjungan/:id/klaim-terkait — klaim E-Klaim paling lanjut yang memuat kunjungan ini
// (null bila belum diklaim). Dipakai dialog "Batal Selesai" IGD/RI/RJ untuk peringatan keras sebelum
// membuka kembali rekam medis yang klaimnya sudah final/terkirim (EG-25).
// Authz: sama dengan transisi status (PATCH …/status) — `registration.kunjungan:read` + scopeKunjungan
// (aktor klinis dibatasi unit kerjanya). Hanya ringkasan status klaim: tanpa NIK, tanpa nilai tarif.

import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { klaimTerkait } from "@/lib/services/eklaim/klaimTerkaitService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  handler: async ({ params }) => reply(await klaimTerkait(params.id)),
});
