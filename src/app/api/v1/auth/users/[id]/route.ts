import { reply, route } from "@/lib/http/route";
import { UpdateUserInput, UserIdParam } from "@/lib/schemas/user";
import { userService } from "@/lib/services/userService";

export const PATCH = route({
  resource: "master.pengguna",
  action: "update",
  params: UserIdParam,
  body: UpdateUserInput,
  handler: async ({ params, body, actor }) => {
    const user = await userService.updateUser(params.id, body, actor);
    return reply(user, { message: `Akun @${user.username} diperbarui` });
  },
});
