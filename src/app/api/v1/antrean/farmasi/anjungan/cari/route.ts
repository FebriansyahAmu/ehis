import { route } from "@/lib/http/route";
import { CariPasienFarmasiInput } from "@/lib/schemas/antrean/anjunganFarmasi";
import { nomorFarmasiService } from "@/lib/services/antrean/nomorFarmasiService";

export const POST = route({
  resource: "antrean.anjunganfarmasi",
  action: "read",
  body: CariPasienFarmasiInput,
  handler: ({ body, actor }) => nomorFarmasiService.cari(body, actor),
});
