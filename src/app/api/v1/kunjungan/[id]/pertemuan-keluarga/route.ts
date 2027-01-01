import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { BatasTerapiParam } from "@/lib/schemas/batasTerapi/batasTerapi";
import { PertemuanInput } from "@/lib/schemas/batasTerapi/pertemuan";
import { pertemuanService } from "@/lib/services/batasTerapi/pertemuanService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: BatasTerapiParam,
  handler: ({ params, actor }) => pertemuanService.daftar(params.id, actor),
});

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: BatasTerapiParam,
  body: PertemuanInput,
  allowWhenLocked: true,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await pertemuanService.catat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Pertemuan dicatat" }),
});
