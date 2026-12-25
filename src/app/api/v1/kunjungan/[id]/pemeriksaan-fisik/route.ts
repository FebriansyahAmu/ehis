// REST: rekam medis — tab Pemeriksaan Fisik (shared IGD/RI/RJ).
//   GET  /api/v1/kunjungan/:id/pemeriksaan-fisik[?lingkup=pasien] → riwayat (terbaru dulu);
//        lingkup=pasien = semua pemeriksaan pasien lintas kunjungan (perjalanan pasien)
//   POST /api/v1/kunjungan/:id/pemeriksaan-fisik → tambah 1 pemeriksaan (append-only, 201)
// RBAC: clinical.pemeriksaan (read/create). ABAC careUnit ditegakkan route() (clinical.* + params.id).

import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { IdParam, PemeriksaanFisikInput, PemeriksaanFisikQuery } from "@/lib/schemas/pemeriksaan/pemeriksaanFisik";
import { pemeriksaanFisikService } from "@/lib/services/pemeriksaan/pemeriksaanFisikService";

export const GET = route({
  resource: "clinical.pemeriksaan",
  action: "read",
  params: IdParam,
  query: PemeriksaanFisikQuery,
  handler: async ({ params, query, actor }) =>
    reply(await pemeriksaanFisikService.list(params.id, actor, query.lingkup)),
});

export const POST = route({
  resource: "clinical.pemeriksaan",
  action: "create",
  params: IdParam,
  body: PemeriksaanFisikInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await pemeriksaanFisikService.add(params.id, body, actor, idPermintaan(idempotencyKey)), {
      status: 201,
      message: "Pemeriksaan fisik tersimpan",
    }),
});
