import { reply, route } from "@/lib/http/route";
import { papanService } from "@/lib/services/intensif/papanService";

export const GET = route({
  resource: "clinical.intensif",
  action: "read",
  scopeKunjungan: false,
  handler: async ({ actor }) => reply(await papanService.papan(actor)),
  aksesDaftar: ({ ruangan, menunggu, perluKonfirmasi }) => ({
    domain: "papan-intensif",
    kunjunganIds: [
      ...ruangan.flatMap(({ bed, tanpaBed }) => [...bed.flatMap(({ pasien }) => pasien ?? []), ...tanpaBed]),
      ...menunggu,
      ...perluKonfirmasi,
    ].map(({ kunjunganId }) => kunjunganId),
  }),
});
