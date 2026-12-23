import { route } from "@/lib/http/route";
import { jadwalDokterService } from "@/lib/services/master/jadwalDokterService";

export const GET = route({
  resource: "antrean.view",
  action: "read",
  handler: () => jadwalDokterService.list({}),
});
