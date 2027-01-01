import { reply, route } from "@/lib/http/route";
import { InstruksiObatParams } from "@/lib/schemas/resep/resep";
import { instruksiObatService } from "@/lib/services/resep/instruksiObatService";

export const POST = route({
  resource: "clinical.resep",
  action: "update",
  params: InstruksiObatParams,
  jalurTambahan: ["pernah_merawat"],
  allowWhenLocked: true,
  handler: async ({ params, actor }) => reply(await instruksiObatService.konfirmasi(params, actor), { message: "Instruksi dikonfirmasi" }),
});
