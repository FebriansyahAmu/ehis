import { reply, route } from "@/lib/http/route";
import { HentiObatInput, HentiObatParams } from "@/lib/schemas/resep/resep";
import { instruksiObatService } from "@/lib/services/resep/instruksiObatService";

export const POST = route({
  resource: "clinical.resep",
  action: "update",
  params: HentiObatParams,
  body: HentiObatInput,
  handler: async ({ params, body, actor }) =>
    reply(await instruksiObatService.hentikan(params, body, actor), { message: "Obat dihentikan" }),
});
