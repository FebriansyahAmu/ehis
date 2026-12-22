import { reply, route } from "@/lib/http/route";
import { PasienBaruInput } from "@/lib/schemas/antrean/anjungan";
import { anjunganService } from "@/lib/services/antrean/anjunganService";

export const POST = route({
  resource: "antrean.anjungan",
  action: "create",
  body: PasienBaruInput,
  handler: async ({ body, actor }) => reply(await anjunganService.pasienBaru(body, actor), { status: 201 }),
});
