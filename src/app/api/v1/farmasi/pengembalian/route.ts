import { route } from "@/lib/http/route";
import { pengembalianService } from "@/lib/services/pengembalian/pengembalianService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  handler: ({ actor }) => pengembalianService.daftarMasuk(actor),
});
