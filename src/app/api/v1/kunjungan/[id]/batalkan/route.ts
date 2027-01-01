// REST: /api/v1/kunjungan/:id/batalkan — Batalkan Kunjungan (administratif, tab Manajemen).
//   scopeKunjungan: actor klinis dibatasi unit kerjanya (anti-IDOR); loket/global bypass.
import { route } from "@/lib/http/route";
import { IdParam, CancelKunjunganInput } from "@/lib/schemas/kunjungan";
import { pembatalanService } from "@/lib/services/kunjungan/pembatalanService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  handler: ({ params }) => pembatalanService.kelayakan(params.id),
});

export const POST = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  body: CancelKunjunganInput,
  handler: ({ params, body, actor }) => pembatalanService.batalkan(params.id, body, actor),
});
