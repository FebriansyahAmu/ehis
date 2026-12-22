import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { UbahPoliInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const PATCH = route({
  resource: "antrean.pengaturan",
  action: "update",
  params: IdParam,
  body: UbahPoliInput,
  handler: async ({ params, body }) =>
    reply(await pengaturanAntreanService.ubahPoli(params.id, body), { message: "Poli antrean diperbarui" }),
});
