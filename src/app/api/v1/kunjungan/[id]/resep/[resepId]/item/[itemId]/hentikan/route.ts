import { reply, route } from "@/lib/http/route";
import { HentiObatInput, HentiObatParams } from "@/lib/schemas/resep/resep";
import { hentiObatService } from "@/lib/services/resep/hentiObatService";

export const POST = route({
  resource: "clinical.resep",
  action: "update",
  params: HentiObatParams,
  body: HentiObatInput,
  handler: async ({ params, body, actor }) =>
    reply(await hentiObatService.hentikan(params, body, actor), { message: "Obat dihentikan" }),
});
