import { route } from "@/lib/http/route";
import { displayService } from "@/lib/services/antrean/displayService";

export const GET = route({
  resource: "antrean.displaypoli",
  action: "read",
  handler: () => displayService.daftarPoli(),
});
