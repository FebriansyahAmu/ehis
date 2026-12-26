import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { FarmasiResepIdParam, FarmasiTelaahInput } from "@/lib/schemas/resep/resep";
import { telaahResepService } from "@/lib/services/resep/telaahResepService";

export const POST = route({
  resource: "ancillary.farmasi.telaah",
  action: "update",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  body: FarmasiTelaahInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await telaahResepService.telaah(params.id, body, actor, idPermintaan(idempotencyKey)), {
      message: body.result === "Disetujui" ? "Resep ditelaah, siap disiapkan" : "Resep dikembalikan ke dokter",
    }),
});
