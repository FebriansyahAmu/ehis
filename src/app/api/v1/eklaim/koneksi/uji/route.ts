// C-A21 POST /api/v1/eklaim/koneksi/uji — uji panggilan baca (search_diagnosis) ke E-Klaim; membuka
// sirkuit yang sedang terbuka. RBAC eklaim.konfigurasi:read.

import { route } from "@/lib/http/route";
import * as koneksiService from "@/lib/services/eklaim/koneksiService";

export const POST = route({
  resource: "eklaim.konfigurasi",
  action: "read",
  handler: ({ actor }) => koneksiService.ujiKoneksi(actor),
});
