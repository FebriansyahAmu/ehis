import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { kunjunganService } from "@/lib/services/kunjunganService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: true,
  params: IdParam,
  handler: ({ kunjungan }) => kunjunganService.rincian(kunjungan),
});
