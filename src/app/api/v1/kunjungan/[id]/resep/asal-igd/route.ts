import { route } from "@/lib/http/route";
import { PenilaianParam } from "@/lib/schemas/intensif/penilaian";
import { obatAsalIgdService } from "@/lib/services/resep/obatAsalIgdService";

export const GET = route({
  resource: "clinical.resep",
  action: "read",
  params: PenilaianParam,
  handler: ({ params }) => obatAsalIgdService.daftar(params.id),
});
