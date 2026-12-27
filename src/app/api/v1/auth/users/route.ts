import { paginated, reply, route } from "@/lib/http/route";
import { CreateUserInput, ListUsersQuery } from "@/lib/schemas/user";
import { userService } from "@/lib/services/userService";

export const GET = route({
  resource: "master.pengguna",
  action: "read",
  query: ListUsersQuery,
  handler: async ({ query }) => {
    const { items, cursor } = await userService.listUsers(query);
    return paginated(items, { cursor });
  },
});

export const POST = route({
  resource: "master.pengguna",
  action: "create",
  body: CreateUserInput,
  handler: async ({ body, actor }) => {
    const user = await userService.createUser(body, actor);
    return reply(user, { status: 201, message: `Akun @${user.username} dibuat` });
  },
});
