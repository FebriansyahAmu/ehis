import { reply, route } from "@/lib/http/route";
import { IdParam, KonfirmasiDosisInput } from "@/lib/schemas/mar/mar";
import { marService } from "@/lib/services/mar/marService";

export const GET = route({
  resource: "clinical.keperawatan",
  action: "read",
  params: IdParam,
  handler: ({ params, actor }) => marService.listPetugas(params.id, actor),
});

export const POST = route({
  resource: "clinical.keperawatan",
  action: "create",
  params: IdParam,
  body: KonfirmasiDosisInput,
  handler: async ({ params, body, actor }) => reply(await marService.konfirmasiPetugas(params.id, body, actor), { status: 201 }),
});
