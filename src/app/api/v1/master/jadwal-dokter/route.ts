import { reply, route } from "@/lib/http/route";
import { BuatJadwalDokterInput, JadwalDokterQuery } from "@/lib/schemas/master/jadwalDokter";
import { jadwalDokterService } from "@/lib/services/master/jadwalDokterService";

export const GET = route({
  resource: "master.dokter",
  action: "read",
  query: JadwalDokterQuery,
  handler: ({ query }) => jadwalDokterService.list(query),
});

export const POST = route({
  resource: "master.dokter",
  action: "create",
  body: BuatJadwalDokterInput,
  handler: async ({ body }) =>
    reply(await jadwalDokterService.buat(body), { status: 201, message: "Jadwal dokter ditambahkan" }),
});
