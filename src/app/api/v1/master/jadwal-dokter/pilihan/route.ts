import { route } from "@/lib/http/route";
import { jadwalDokterService } from "@/lib/services/master/jadwalDokterService";

export const GET = route({
  resource: "master.dokter",
  action: "create",
  handler: () => jadwalDokterService.pilihan(),
});
