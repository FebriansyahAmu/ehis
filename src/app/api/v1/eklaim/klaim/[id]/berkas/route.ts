// C-A26 /api/v1/eklaim/klaim/:id/berkas — berkas pendukung klaim (C-S09).
//   GET  → dokumen RME yang bisa ditarik (status per jenis) + daftar berkas. RBAC eklaim.view:read.
//   POST → unggah berkas (multipart: berkas, jenis, keterangan?). PDF/JPG/PNG ≤ 10 MB. RBAC eklaim.berkas:create.

import { route } from "@/lib/http/route";
import { Errors } from "@/lib/errors/appError";
import { BATAS_UKURAN_BERKAS } from "@/lib/schemas/eklaim/berkas";
import { KlaimIdParams } from "@/lib/schemas/eklaim/klaimInput";
import * as berkasService from "@/lib/services/eklaim/berkasService";

export const GET = route({
  resource: "eklaim.view",
  action: "read",
  params: KlaimIdParams,
  handler: ({ params }) => berkasService.listBerkas(params.id),
});

/** Ruang untuk isian form & batas multipart di atas ukuran berkas. */
const SISA_MULTIPART = 64 * 1024;

export const POST = route({
  resource: "eklaim.berkas",
  action: "create",
  params: KlaimIdParams,
  handler: async ({ req, params, actor }) => {
    const panjang = Number(req.headers.get("content-length") ?? "0");
    if (panjang > BATAS_UKURAN_BERKAS + SISA_MULTIPART) throw Errors.validation("Ukuran berkas melebihi batas 10 MB — kecilkan atau pisah berkasnya");
    if (!(req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) throw Errors.validation("Kirim berkas sebagai unggahan formulir");
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw Errors.validation("Berkas tidak terbaca — coba unggah ulang");
    }
    return berkasService.unggah(params.id, form, actor);
  },
});
