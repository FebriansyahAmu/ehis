import { reply, route } from "@/lib/http/route";
import { HapusQuery, IdParam } from "@/lib/schemas/antrean/nilai";
import { UbahLoketInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const PATCH = route({
  resource: "antrean.pengaturan",
  action: "update",
  params: IdParam,
  body: UbahLoketInput,
  handler: async ({ params, body }) =>
    reply(await pengaturanAntreanService.ubahLoket(params.id, body), { message: "Loket diperbarui" }),
});

export const DELETE = route({
  resource: "antrean.pengaturan",
  action: "delete",
  params: IdParam,
  query: HapusQuery,
  handler: async ({ params, query, actor }) => {
    await pengaturanAntreanService.hapusLoket(params.id, query.expectedVersion, actor);
    return reply({ id: params.id }, { message: "Loket dihapus" });
  },
});
