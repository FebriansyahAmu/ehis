import { reply, route } from "@/lib/http/route";
import { pindahanService } from "@/lib/services/intensif/pindahanService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  scopeKunjungan: false,
  handler: async ({ actor }) => reply(await pindahanService.daftar(actor)),
  aksesDaftar: (pindahan) => ({ domain: "pindahan-intensif", kunjunganIds: pindahan.map(({ kunjunganId }) => kunjunganId) }),
});
