import { idPermintaan } from "@/lib/http/idPermintaan";
import { reply, route } from "@/lib/http/route";
import { IdParam, PengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";
import { pengembalianService } from "@/lib/services/pengembalian/pengembalianService";

export const GET = route({
  resource: "clinical.pengembalian",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await pengembalianService.daftar(params.id, actor)),
});

export const POST = route({
  resource: "clinical.pengembalian",
  action: "create",
  allowWhenLocked: true,
  params: IdParam,
  body: PengembalianInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await pengembalianService.buat(params.id, body, actor, idPermintaan(idempotencyKey)), {
      status: 201,
      message: "Pengembalian dikirim ke Farmasi",
    }),
});
