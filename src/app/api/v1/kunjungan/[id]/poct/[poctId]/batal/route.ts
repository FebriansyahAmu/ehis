import { route, reply } from "@/lib/http/route";
import { BatalPoctInput, PoctParam } from "@/lib/schemas/lab/poct";
import { poctService } from "@/lib/services/lab/poctService";

export const POST = route({
  resource: "clinical.tindakan",
  action: "update",
  params: PoctParam,
  body: BatalPoctInput,
  handler: async ({ params, body, actor }) =>
    reply(await poctService.batal(params.id, params.poctId, body.alasan, actor), { message: "Hasil POCT dibatalkan" }),
});
