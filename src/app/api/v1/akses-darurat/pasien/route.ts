import { route } from "@/lib/http/route";
import { CariDaruratQuery } from "@/lib/schemas/akses/akses";
import { aksesDaruratService } from "@/lib/services/akses/aksesDaruratService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  scopeKunjungan: false,
  query: CariDaruratQuery,
  handler: ({ query, actor }) => aksesDaruratService.cari(query, actor),
  aksesDaftar: (pasien) => ({ kunjunganIds: pasien.map(({ kunjunganId }) => kunjunganId), domain: "akses-darurat" }),
});
