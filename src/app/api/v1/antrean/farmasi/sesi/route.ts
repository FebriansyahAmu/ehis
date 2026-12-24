import { reply, route } from "@/lib/http/route";
import { BukaSesiInput } from "@/lib/schemas/antrean/sesiLoket";
import { sesiFarmasiService } from "@/lib/services/antrean/sesiLoketService";

export const GET = route({
  resource: "antrean.farmasi",
  action: "read",
  handler: ({ actor }) => sesiFarmasiService.list(actor),
});

export const POST = route({
  resource: "antrean.farmasi",
  action: "create",
  body: BukaSesiInput,
  handler: async ({ body, actor }) =>
    reply(await sesiFarmasiService.buka(body, actor), { status: 201, message: "Loket farmasi dibuka" }),
});
