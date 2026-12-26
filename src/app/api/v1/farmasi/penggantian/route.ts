import { route } from "@/lib/http/route";
import { penggantianTroliService } from "@/lib/services/resep/penggantianTroliService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  handler: ({ actor }) => penggantianTroliService.daftar(actor),
});
