import { reply, route } from "@/lib/http/route";
import { PasienLamaInput } from "@/lib/schemas/antrean/anjungan";
import { anjunganService } from "@/lib/services/antrean/anjunganService";

export const POST = route({
  resource: "antrean.anjungan",
  action: "create",
  body: PasienLamaInput,
  handler: async ({ body, actor }) => reply(await anjunganService.pasienLama(body, actor), { status: 201 }),
});
