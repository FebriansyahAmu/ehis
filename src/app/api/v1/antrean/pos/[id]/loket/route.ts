import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { BuatLoketInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const POST = route({
  resource: "antrean.pengaturan",
  action: "create",
  params: IdParam,
  body: BuatLoketInput,
  handler: async ({ params, body }) =>
    reply(await pengaturanAntreanService.buatLoket(params.id, body), { status: 201, message: "Loket ditambahkan" }),
});
