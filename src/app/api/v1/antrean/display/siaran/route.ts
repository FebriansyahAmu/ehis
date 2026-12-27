import { sesiMasihBerlaku } from "@/lib/auth/actor";
import { route } from "@/lib/http/route";
import { aliranSse } from "@/lib/http/sse";
import { siaranDisplay } from "@/lib/services/antrean/siaranDisplay";

export const GET = route({
  resource: "antrean.display",
  action: "read",
  handler: ({ req }) =>
    aliranSse(
      req.signal,
      (kirim) =>
        siaranDisplay.langganan(
          (data) => kirim("display", data),
          (isi) => isi,
        ),
      () => sesiMasihBerlaku(req),
    ),
});
