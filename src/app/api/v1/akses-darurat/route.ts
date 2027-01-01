import { reply, route } from "@/lib/http/route";
import { BukaDaruratInput } from "@/lib/schemas/akses/akses";
import { aksesDaruratService } from "@/lib/services/akses/aksesDaruratService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "read",
  scopeKunjungan: false,
  body: BukaDaruratInput,
  handler: async ({ body, actor }) => reply(await aksesDaruratService.buka(body, actor), { status: 201, message: "Akses darurat dibuka" }),
});
