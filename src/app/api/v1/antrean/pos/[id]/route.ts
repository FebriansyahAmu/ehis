import { reply, route } from "@/lib/http/route";
import { HapusQuery, IdParam } from "@/lib/schemas/antrean/nilai";
import { UbahPosInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const PATCH = route({
  resource: "antrean.pengaturan",
  action: "update",
  params: IdParam,
  body: UbahPosInput,
  handler: async ({ params, body }) =>
    reply(await pengaturanAntreanService.ubahPos(params.id, body), { message: "Pos pelayanan diperbarui" }),
});

export const DELETE = route({
  resource: "antrean.pengaturan",
  action: "delete",
  params: IdParam,
  query: HapusQuery,
  handler: async ({ params, query }) => {
    await pengaturanAntreanService.hapusPos(params.id, query.expectedVersion);
    return reply({ id: params.id }, { message: "Pos pelayanan dihapus" });
  },
});
