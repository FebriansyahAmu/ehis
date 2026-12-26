import { reply, route } from "@/lib/http/route";
import { KebijakanObatInput } from "@/lib/schemas/master/kebijakanObat";
import { kebijakanObatService } from "@/lib/services/master/kebijakanObatService";

export const GET = route({
  resource: "master.konfigurasi",
  action: "read",
  handler: () => kebijakanObatService.muat(),
});

export const PUT = route({
  resource: "master.konfigurasi",
  action: "update",
  body: KebijakanObatInput,
  handler: async ({ body, actor }) => reply(await kebijakanObatService.simpan(body, actor), { message: "Kebijakan obat disimpan" }),
});
