import { route } from "@/lib/http/route";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const GET = route({
  resource: "antrean.pengaturan",
  action: "create",
  handler: () => pengaturanAntreanService.listCalonPoli(),
});
