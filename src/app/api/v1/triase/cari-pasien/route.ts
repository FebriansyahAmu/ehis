// REST: cari pasien dari dialog triase IGD — GET /api/v1/triase/cari-pasien?q=
// Perawat IGD tak memegang izin registrasi; jawaban dibatasi ke data pengenal (No. RM, nama,
// jenis kelamin, umur, kunjungan aktif) — tanpa NIK/alamat/kontak.

import { route } from "@/lib/http/route";
import { CariPasienTriaseQuery } from "@/lib/schemas/triase";
import { triaseService } from "@/lib/services/triaseService";

export const GET = route({
  resource: "clinical.igd",
  action: "read",
  scopeKunjungan: false,
  query: CariPasienTriaseQuery,
  handler: ({ query, actor }) => triaseService.cariPasien(query, actor),
});
