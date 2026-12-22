import { berkas, route } from "@/lib/http/route";
import { SuaraQuery } from "@/lib/schemas/antrean/display";
import { suaraService } from "@/lib/services/antrean/suaraService";

export const GET = route({
  resource: "antrean.display",
  action: "read",
  query: SuaraQuery,
  handler: async ({ query }) =>
    berkas(await suaraService.bacakan(query), { contentType: "audio/wav", namaFile: "panggilan.wav" }, null),
});
