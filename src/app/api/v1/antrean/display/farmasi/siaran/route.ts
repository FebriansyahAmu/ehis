import { route } from "@/lib/http/route";
import { aliranSse } from "@/lib/http/sse";
import { siaranFarmasi } from "@/lib/services/antrean/siaranDisplay";

export const GET = route({
  resource: "antrean.displayfarmasi",
  action: "read",
  handler: ({ req }) =>
    aliranSse(req.signal, (kirim) =>
      siaranFarmasi.langganan(
        (data) => kirim("display", data),
        (isi) => isi,
      ),
    ),
});
