import { route } from "@/lib/http/route";
import { anjunganService } from "@/lib/services/antrean/anjunganService";

export const GET = route({
  resource: "antrean.anjungan",
  action: "read",
  handler: () => anjunganService.kesiapan(),
});
