// REST: tanggal pulang SEP rawat inap (tab Pasien Pulang RI → Surat Kontrol, langkah 2).
//   GET /api/v1/kunjungan/:id/sep/tgl-pulang → status langkah pulang + gerbang surat kontrol
//   PUT /api/v1/kunjungan/:id/sep/tgl-pulang → kirim V-Claim SEP/2.0/updtglplg (tanggal & status
//       pulang diturunkan server dari kunjungan + disposisi) lalu simpan ke bpjs.SEP
// RBAC clinical.rekammedis; ABAC careUnit ditegakkan route(). Kunjungan selesai = terkunci, jadi
// tulis diizinkan saat terkunci (dokumen administrasi kepulangan, seperti surat kontrol).
import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { UpdateTglPulangInput } from "@/lib/schemas/sep/tglPulang";
import { tglPulangService } from "@/lib/services/sep/tglPulangService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await tglPulangService.getStatus(params.id, actor)),
});

export const PUT = route({
  resource: "clinical.rekammedis",
  action: "update",
  allowWhenLocked: true,
  params: IdParam,
  body: UpdateTglPulangInput,
  handler: async ({ params, body, actor }) =>
    reply(await tglPulangService.update(params.id, body, actor), {
      message: "Tanggal pulang terkirim ke SEP",
    }),
});
