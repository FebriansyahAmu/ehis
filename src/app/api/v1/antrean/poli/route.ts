import { reply, route } from "@/lib/http/route";
import { BuatPoliInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const GET = route({
  resource: "antrean.pengaturan",
  action: "read",
  handler: () => pengaturanAntreanService.listPoli(),
});

export const POST = route({
  resource: "antrean.pengaturan",
  action: "create",
  body: BuatPoliInput,
  handler: async ({ body }) =>
    reply(await pengaturanAntreanService.buatPoli(body), { status: 201, message: "Poli antrean ditambahkan" }),
});
