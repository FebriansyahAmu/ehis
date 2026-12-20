// REST: loket — triase IGD yang belum ditautkan, untuk dipilih di Daftar Kunjungan IGD.
//   GET /api/v1/registrasi/triase-igd?tanggal=YYYY-MM-DD[&pasienId=]
// Gate loket (registration.kunjungan:create) — petugas pendaftaran tak memegang clinical.igd.
// Jawaban = ringkasan (nama, level, keluhan, waktu, perawat), bukan isi pengkajian lengkap.

import { route } from "@/lib/http/route";
import { TriasePraQuery } from "@/lib/schemas/triase";
import { triaseService } from "@/lib/services/triaseService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "create",
  scopeKunjungan: false,
  query: TriasePraQuery,
  handler: ({ query, actor }) => triaseService.listBelumTertaut(query, actor),
});
