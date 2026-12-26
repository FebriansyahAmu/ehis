import { reply, route } from "@/lib/http/route";
import { ItemParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const DELETE = route({
  resource: "clinical.rekammedis",
  action: "delete",
  params: ItemParam,
  handler: async ({ params }) => {
    await intakeOutputService.removeEntry(params.id, params.itemId);
    return reply(null, { message: "Catatan cairan dihapus" });
  },
});
