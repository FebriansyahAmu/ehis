// C-A23 /api/v1/eklaim/klaim/:id/catatan — catatan & komentar internal RS (tidak dikirim ke E-Klaim).
//   GET  → daftar (disematkan dulu, lalu terbaru). RBAC eklaim.view:read.
//   POST → tulis catatan/komentar baru → daftar terbaru. RBAC eklaim.catatan:create.

import { route } from "@/lib/http/route";
import { TambahCatatanSchema } from "@/lib/schemas/eklaim/berkasInput";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as catatan from "@/lib/services/eklaim/catatanService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  params: KlaimIdParams,
  handler: ({ params, actor }) => catatan.listCatatan(params.id, actor),
});

export const POST = route({
  resource: "eklaim.catatan",
  action: "create",
  params: KlaimIdParams,
  body: TambahCatatanSchema,
  handler: ({ params, body, actor }) => catatan.tambahCatatan(params.id, body, actor),
});
