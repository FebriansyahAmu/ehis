import { route } from "@/lib/http/route";
import { FarmasiResepIdParam } from "@/lib/schemas/resep/resep";
import { penyerahanResepService } from "@/lib/services/resep/penyerahanResepService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  handler: ({ params, actor }) => penyerahanResepService.listPenerima(params.id, actor),
});
