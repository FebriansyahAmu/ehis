import { route } from "@/lib/http/route";
import { BatasTerapiParam } from "@/lib/schemas/batasTerapi/batasTerapi";
import { batasTerapiService } from "@/lib/services/batasTerapi/batasTerapiService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: BatasTerapiParam,
  handler: ({ params }) => batasTerapiService.ringkas(params.id),
});
