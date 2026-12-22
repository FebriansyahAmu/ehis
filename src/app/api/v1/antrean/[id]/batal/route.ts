import { reply, route } from "@/lib/http/route";
import { BatalAntreanInput } from "@/lib/schemas/antrean/antrean";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { antreanService } from "@/lib/services/antrean/antreanService";

export const POST = route({
  resource: "antrean.antrean",
  action: "delete",
  params: IdParam,
  body: BatalAntreanInput,
  handler: async ({ params, body, actor }) =>
    reply(await antreanService.batal(params.id, body, actor), { message: "Antrean dibatalkan" }),
});
