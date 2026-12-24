import { route } from "@/lib/http/route";
import { KodebookingInput } from "@/lib/schemas/antrean/anjungan";
import { nomorFarmasiService } from "@/lib/services/antrean/nomorFarmasiService";

export const POST = route({
  resource: "antrean.farmasi",
  action: "update",
  body: KodebookingInput,
  handler: ({ body, actor }) => nomorFarmasiService.beri(body, actor),
});
