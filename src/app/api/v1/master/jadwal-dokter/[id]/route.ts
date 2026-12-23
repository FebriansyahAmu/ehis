import { reply, route } from "@/lib/http/route";
import { HapusQuery, IdParam } from "@/lib/schemas/antrean/nilai";
import { UbahJadwalDokterInput } from "@/lib/schemas/master/jadwalDokter";
import { jadwalDokterService } from "@/lib/services/master/jadwalDokterService";

export const GET = route({
  resource: "master.dokter",
  action: "read",
  params: IdParam,
  handler: ({ params }) => jadwalDokterService.detail(params.id),
});

export const PATCH = route({
  resource: "master.dokter",
  action: "update",
  params: IdParam,
  body: UbahJadwalDokterInput,
  handler: async ({ params, body }) =>
    reply(await jadwalDokterService.ubah(params.id, body), { message: "Jadwal dokter diperbarui" }),
});

export const DELETE = route({
  resource: "master.dokter",
  action: "delete",
  params: IdParam,
  query: HapusQuery,
  handler: async ({ params, query }) => {
    await jadwalDokterService.hapus(params.id, query.expectedVersion);
    return reply({ id: params.id }, { message: "Jadwal dokter dihapus" });
  },
});
