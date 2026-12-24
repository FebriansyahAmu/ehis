import { route } from "@/lib/http/route";
import { KodebookingInput } from "@/lib/schemas/antrean/anjungan";
import { nomorFarmasiService } from "@/lib/services/antrean/nomorFarmasiService";

export const POST = route({
  resource: "antrean.anjunganfarmasi",
  action: "create",
  body: KodebookingInput,
  handler: ({ body, actor }) => nomorFarmasiService.ambil(body, actor),
});
