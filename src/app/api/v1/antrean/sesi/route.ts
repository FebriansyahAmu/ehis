import { reply, route } from "@/lib/http/route";
import { BukaSesiInput } from "@/lib/schemas/antrean/sesiLoket";
import { sesiLoketService } from "@/lib/services/antrean/sesiLoketService";

export const GET = route({
  resource: "antrean.loket",
  action: "read",
  handler: ({ actor }) => sesiLoketService.list(actor),
});

export const POST = route({
  resource: "antrean.loket",
  action: "create",
  body: BukaSesiInput,
  handler: async ({ body, actor }) =>
    reply(await sesiLoketService.buka(body, actor), { status: 201, message: "Loket dibuka" }),
});
