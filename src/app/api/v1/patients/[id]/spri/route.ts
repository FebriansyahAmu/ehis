import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/patient";
import { spriService } from "@/lib/services/spri/spriService";

export const GET = route({
  resource: "registration.kunjungan",
  action: "read",
  scopeKunjungan: false,
  params: IdParam,
  handler: async ({ params }) => reply(await spriService.listBerlakuPasien(params.id)),
});
