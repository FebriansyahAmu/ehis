import { sesiMasihBerlaku } from "@/lib/auth/actor";
import { route } from "@/lib/http/route";
import { aliranSse } from "@/lib/http/sse";
import { DisplayFarmasiQuery } from "@/lib/schemas/antrean/display";
import { pilihFarmasi } from "@/lib/services/antrean/displayService";
import { siaranFarmasi } from "@/lib/services/antrean/siaranDisplay";

export const GET = route({
  resource: "antrean.displayfarmasi",
  action: "read",
  query: DisplayFarmasiQuery,
  handler: ({ req, query }) =>
    aliranSse(
      req.signal,
      (kirim) =>
        siaranFarmasi.langganan(
          (data) => kirim("display", data),
          (isi) => pilihFarmasi(isi, query.pos),
        ),
      () => sesiMasihBerlaku(req),
    ),
});
