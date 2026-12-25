import { reply, route } from "@/lib/http/route";
import { sesiLoketService } from "@/lib/services/antrean/sesiLoketService";

export const GET = route({
  resource: "antrean.loket",
  action: "read",
  handler: async ({ actor }) => reply(await sesiLoketService.menunggu(actor)),
});
