import { reply, route } from "@/lib/http/route";
import { ItemParam } from "@/lib/schemas/pengembalian/pengembalian";
import { pengembalianService } from "@/lib/services/pengembalian/pengembalianService";

export const DELETE = route({
  resource: "clinical.pengembalian",
  action: "update",
  allowWhenLocked: true,
  params: ItemParam,
  handler: async ({ params, actor }) => {
    await pengembalianService.batalkan(params.id, params.itemId, actor);
    return reply(null, { message: "Pengembalian dibatalkan" });
  },
});
