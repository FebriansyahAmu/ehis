// REST: GET /api/v1/patients/ringkasan — angka ubin halaman Pasien registrasi: total pasien,
// sedang dilayani (punya kunjungan aktif), perlu dilengkapi (draf / tak dikenal), terdaftar hari
// ini (zona RS), dan jumlah per penjamin primer. Agregat saja — tanpa data pribadi.
// RBAC registration.pasien:read (sama dengan daftar pasien).

import { route } from "@/lib/http/route";
import { patientService } from "@/lib/services/patientService";

export const GET = route({
  resource: "registration.pasien",
  action: "read",
  handler: () => patientService.ringkasanDaftar(),
});
