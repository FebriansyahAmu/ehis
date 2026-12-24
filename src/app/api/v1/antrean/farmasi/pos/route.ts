import { route } from "@/lib/http/route";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const GET = route({
  resource: "antrean.farmasi",
  action: "read",
  handler: () => pengaturanAntreanService.listPos("Farmasi"),
});
