import { reply, route } from "@/lib/http/route";
import { BuatPosInput } from "@/lib/schemas/antrean/pengaturan";
import { pengaturanAntreanService } from "@/lib/services/antrean/pengaturanService";

export const GET = route({
  resource: "antrean.pengaturan",
  action: "read",
  handler: () => pengaturanAntreanService.listPos(),
});

export const POST = route({
  resource: "antrean.pengaturan",
  action: "create",
  body: BuatPosInput,
  handler: async ({ body }) =>
    reply(await pengaturanAntreanService.buatPos(body), { status: 201, message: "Pos pelayanan ditambahkan" }),
});
