import { reply, route } from "@/lib/http/route";
import { userService } from "@/lib/services/userService";

export const GET = route({
  resource: "master.pengguna",
  action: "read",
  handler: async () => reply(await userService.ringkasan()),
});
