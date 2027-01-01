import { reply, route } from "@/lib/http/route";
import { BatasTerapiParam, KonfirmasiSaksiInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import { batasTerapiService } from "@/lib/services/batasTerapi/batasTerapiService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: BatasTerapiParam,
  handler: ({ params, actor }) => batasTerapiService.listSaksi(params.id, actor),
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: BatasTerapiParam,
  body: KonfirmasiSaksiInput,
  handler: async ({ params, body, actor }) => reply(await batasTerapiService.konfirmasiSaksi(params.id, body, actor), { status: 201 }),
});
