import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/patient";
import { riwayatPasienService } from "@/lib/services/riwayatPasien/riwayatPasienService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: false,
  params: IdParam,
  handler: async ({ params, actor }) => reply(await riwayatPasienService.list(params.id, actor)),
});
