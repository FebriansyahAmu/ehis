import { paginated, route } from "@/lib/http/route";
import { ListRiwayatAkunQuery } from "@/lib/schemas/pengguna/riwayatAkun";
import { UserIdParam } from "@/lib/schemas/user";
import { userService } from "@/lib/services/userService";

export const GET = route({
  resource: "master.pengguna",
  action: "read",
  params: UserIdParam,
  query: ListRiwayatAkunQuery,
  handler: async ({ params, query }) => {
    const { items, cursor } = await userService.listRiwayat(params.id, query);
    return paginated(items, { cursor });
  },
});
