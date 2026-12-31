import { z } from "zod";
import { reply, route } from "@/lib/http/route";
import { penilaianIntensifService } from "@/lib/services/intensif/penilaianIntensifService";

export const POST = route({
  resource: "clinical.intensif",
  action: "update",
  scopeKunjungan: false,
  params: z.object({ id: z.uuid() }),
  handler: async ({ params, actor }) =>
    reply(await penilaianIntensifService.konfirmasiMilik(params.id, actor), { message: "Penilaian dikonfirmasi" }),
});
