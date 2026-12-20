// REST: triase IGD PRA-PENDAFTARAN (pasien ditriase sebelum didaftarkan loket).
//   GET  /api/v1/triase?tanggal=YYYY-MM-DD[&pasienId=] → triase belum tertaut pada hari RS itu
//   POST /api/v1/triase                                 → simpan triase tanpa kunjungan
// Bukan rute /kunjungan/:id → scopeKunjungan dimatikan; tautan ke kunjungan terjadi saat
// Daftar Kunjungan IGD (RegisterKunjunganInput.triaseId).

import { route, reply } from "@/lib/http/route";
import { TriasePraInput, TriasePraQuery } from "@/lib/schemas/triase";
import { triaseService } from "@/lib/services/triaseService";

export const GET = route({
  resource: "clinical.igd",
  action: "read",
  scopeKunjungan: false,
  query: TriasePraQuery,
  handler: ({ query, actor }) => triaseService.listBelumTertaut(query, actor),
});

export const POST = route({
  resource: "clinical.igd",
  action: "create",
  scopeKunjungan: false,
  body: TriasePraInput,
  handler: async ({ body, actor }) =>
    reply(await triaseService.savePra(body, actor), {
      status: 201,
      message: "Triase tersimpan — lanjutkan pendaftaran kunjungan IGD",
    }),
});
