import { reply, route } from "@/lib/http/route";
import { AturPinInput } from "@/lib/schemas/pin/pin";
import { pinService } from "@/lib/services/pin/pinService";

export const GET = route({ handler: ({ actor }) => pinService.getStatus(actor) });

export const PUT = route({
  body: AturPinInput,
  handler: async ({ body, actor }) => reply(await pinService.atur(body, actor), { message: "PIN disimpan" }),
});
