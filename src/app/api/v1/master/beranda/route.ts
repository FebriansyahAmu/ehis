import { reply, route } from "@/lib/http/route";
import { berandaMasterService } from "@/lib/services/master/beranda/berandaMasterService";

export const GET = route({
  resource: "master.view",
  action: "read",
  handler: async ({ actor }) => reply(await berandaMasterService.muat(actor)),
});
