import { reply, route } from "@/lib/http/route";
import { HapusPertemuanInput, PertemuanParam } from "@/lib/schemas/batasTerapi/pertemuan";
import { pertemuanService } from "@/lib/services/batasTerapi/pertemuanService";

export const DELETE = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: PertemuanParam,
  body: HapusPertemuanInput,
  allowWhenLocked: true,
  handler: async ({ params, body, actor }) => {
    await pertemuanService.hapus(params.id, params.itemId, body, actor);
    return reply(null, { message: "Catatan pertemuan dihapus" });
  },
});
