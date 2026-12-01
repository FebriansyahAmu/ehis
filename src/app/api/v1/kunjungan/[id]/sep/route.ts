// REST: PATCH /api/v1/kunjungan/:id/sep — Update SEP terbit (tab Update SEP, detail kunjungan).
// Kirim V-Claim `SEP/2.0/update` (mock selalu sukses di BPJS_MODE=mock) lalu simpan ke bpjs.SEP
// dengan penjaga versi. Gate registration.kunjungan:update (sama dengan pintu lain yang menulis SEP
// kunjungan: linkRujukan, sync jaminan kecelakaan). Route TIPIS.
import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { UpdateSepInput } from "@/lib/schemas/sep/updateSep";
import { updateSepService } from "@/lib/services/sep/updateSepService";

export const PATCH = route({
  resource: "registration.kunjungan",
  action: "update",
  params: IdParam,
  body: UpdateSepInput,
  handler: async ({ params, body, actor }) =>
    reply(await updateSepService.update(params.id, body, actor), {
      message: "SEP diperbarui",
    }),
});
