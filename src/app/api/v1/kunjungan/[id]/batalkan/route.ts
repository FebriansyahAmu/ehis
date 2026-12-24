// REST: /api/v1/kunjungan/:id/batalkan — Batalkan Kunjungan (administratif, tab Manajemen).
//   GET  → kelayakan pembatalan (status transisional + rincian aktivitas klinis).
//   POST → batalkan (guard: rekam medis/tindakan/order harus NOL) + simpan alasan.
//   scopeKunjungan: actor klinis dibatasi unit kerjanya (anti-IDOR); loket/global bypass.
import { route } from "@/lib/http/route";
import { IdParam, CancelKunjunganInput } from "@/lib/schemas/kunjungan";
import { pembatalanService } from "@/lib/services/kunjungan/pembatalanService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  handler: ({ params, actor }) => pembatalanService.kelayakan(params.id, actor),
});

export const POST = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  body: CancelKunjunganInput,
  handler: ({ params, body, actor }) => pembatalanService.batalkan(params.id, body, actor),
});
