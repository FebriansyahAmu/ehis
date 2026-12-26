import { route } from "@/lib/http/route";
import { isiTroliService } from "@/lib/services/resep/isiTroliService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  handler: ({ actor }) => isiTroliService.daftar(actor),
});
