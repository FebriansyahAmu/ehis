import { sesiMasihBerlaku } from "@/lib/auth/actor";
import { route } from "@/lib/http/route";
import { aliranSse } from "@/lib/http/sse";
import { DisplayPoliQuery } from "@/lib/schemas/antrean/display";
import { pilihPoli } from "@/lib/services/antrean/displayService";
import { siaranPoli } from "@/lib/services/antrean/siaranDisplay";

export const GET = route({
  resource: "antrean.displaypoli",
  action: "read",
  query: DisplayPoliQuery,
  handler: ({ req, query }) =>
    aliranSse(
      req.signal,
      (kirim) =>
        siaranPoli.langganan(
          (data) => kirim("display", data),
          (isi) => pilihPoli(isi, query.poli),
        ),
      () => sesiMasihBerlaku(req),
    ),
});
