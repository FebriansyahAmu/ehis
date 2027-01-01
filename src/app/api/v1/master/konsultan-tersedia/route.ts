// REST: dokter konsultan tersedia (konsumen klinis — tab Konsultasi, picker "Dokter Konsultan").
//   GET /api/v1/master/konsultan-tersedia → [{ pegawaiId, nama, spesialistik }] — dokter aktif
//   yang akunnya bisa menjawab, supaya permintaannya pasti sampai.
// Gate `clinical.konsultasi:read` (pola *-tersedia, bukan master.pegawai); scopeKunjungan:false.

import { route, reply } from "@/lib/http/route";
import { konsultasiService } from "@/lib/services/konsultasi/konsultasiService";

export const GET = route({
  resource: "clinical.konsultasi",
  action: "read",
  scopeKunjungan: false,
  handler: async () => reply(await konsultasiService.listKonsultan()),
});
