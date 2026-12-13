// REST: Gizi & Nutrisi — asupan makan per waktu makan (Comstock).
//   POST   /api/v1/kunjungan/:id/gizi/asupan                       → catat/ubah 1 slot (terbaru berlaku, 201)
//   DELETE /api/v1/kunjungan/:id/gizi/asupan?tanggal=&waktu=       → hapus catatan slot (salah input)
// RBAC: clinical.rekammedis (create/delete). ABAC careUnit ditegakkan route().

import { route, reply } from "@/lib/http/route";
import { AsupanInput, AsupanSlotQuery, IdParam } from "@/lib/schemas/gizi/giziNutrisi";
import { giziNutrisiService } from "@/lib/services/gizi/giziNutrisiService";

export const POST = route({
  resource: "clinical.rekammedis",
  action: "create",
  params: IdParam,
  body: AsupanInput,
  handler: async ({ params, body, actor }) =>
    reply(await giziNutrisiService.catatAsupan(params.id, body, actor), {
      status: 201,
      message: "Asupan makan tercatat",
    }),
});

export const DELETE = route({
  resource: "clinical.rekammedis",
  action: "delete",
  params: IdParam,
  query: AsupanSlotQuery,
  handler: async ({ params, query, actor }) => {
    await giziNutrisiService.hapusAsupan(params.id, query, actor);
    return reply(null, { message: "Catatan asupan dihapus" });
  },
});
