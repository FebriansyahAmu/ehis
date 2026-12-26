import { route } from "@/lib/http/route";
import { FarmasiResepIdParam } from "@/lib/schemas/resep/resep";
import { resepService } from "@/lib/services/resep/resepService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  handler: ({ params, actor }) => resepService.listPendamping(params.id, actor),
});
