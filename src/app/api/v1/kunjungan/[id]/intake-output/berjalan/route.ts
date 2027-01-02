import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/intakeOutput/intakeOutput";
import { intakeOutputService } from "@/lib/services/intakeOutput/intakeOutputService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params }) => reply(await intakeOutputService.berjalan(params.id)),
});
