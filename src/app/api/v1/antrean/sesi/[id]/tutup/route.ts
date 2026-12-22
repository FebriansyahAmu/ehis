import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { sesiLoketService } from "@/lib/services/antrean/sesiLoketService";

export const POST = route({
  resource: "antrean.loket",
  action: "update",
  params: IdParam,
  handler: async ({ params, actor }) =>
    reply(await sesiLoketService.tutup(params.id, actor), { message: "Loket ditutup" }),
});
