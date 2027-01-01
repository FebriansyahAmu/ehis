import { reply, route } from "@/lib/http/route";
import { KebijakanBatasTerapiInput } from "@/lib/schemas/master/kebijakanBatasTerapi";
import { kebijakanBatasTerapiService } from "@/lib/services/master/kebijakanBatasTerapiService";

export const GET = route({
  resource: "master.konfigurasi",
  action: "read",
  handler: () => kebijakanBatasTerapiService.muat(),
});

export const PUT = route({
  resource: "master.konfigurasi",
  action: "update",
  body: KebijakanBatasTerapiInput,
  handler: async ({ body, actor }) => reply(await kebijakanBatasTerapiService.simpan(body, actor), { message: "Kebijakan batas terapi disimpan" }),
});

export const DELETE = route({
  resource: "master.konfigurasi",
  action: "update",
  handler: async ({ actor }) => {
    await kebijakanBatasTerapiService.hapus(actor);
    return reply(null, { message: "Kebijakan batas terapi dihapus" });
  },
});
