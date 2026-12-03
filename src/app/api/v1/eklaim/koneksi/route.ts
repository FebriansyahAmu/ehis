// C-A21 GET /api/v1/eklaim/koneksi — status konektor (mode, terhubung, pemeriksaan terakhir, sirkuit).
// RBAC eklaim.view:read: banner status dipakai semua pengguna worklist; tidak memuat kunci/URL lengkap.

import { route } from "@/lib/http/route";
import * as koneksiService from "@/lib/services/eklaim/koneksiService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  handler: () => koneksiService.getKoneksi(),
});
