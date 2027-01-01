import { reply, route } from "@/lib/http/route";
import { PenilaianItemParam } from "@/lib/schemas/intensif/penilaian";
import { penilaianIntensifService } from "@/lib/services/intensif/penilaianIntensifService";

export const POST = route({
  resource: "clinical.intensif",
  action: "update",
  params: PenilaianItemParam,
  jalurTambahan: ["pernah_merawat"],
  allowWhenLocked: true,
  handler: async ({ params, actor }) =>
    reply(await penilaianIntensifService.konfirmasi(params.id, params.itemId, actor), { message: "Penilaian dikonfirmasi" }),
});
