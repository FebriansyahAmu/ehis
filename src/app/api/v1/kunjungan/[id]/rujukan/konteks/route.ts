// REST: GET /api/v1/kunjungan/:id/rujukan/konteks — bahan form Rujukan Keluar, semua diselesaikan
// server: jalur (JKN V-Claim / surat RS umum), SEP terbit, peserta (No. Kartu disamarkan), PPK & nama
// RS asal, dokter perujuk (DPJP), user WS, diagnosa kunjungan, tanggal hari ini (zona RS).
// RBAC: clinical.rekammedis:read. ABAC careUnit ditegakkan route() (clinical.* + params.id).

import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/rujukanEksternal/rujukanEksternal";
import { rujukanEksternalService } from "@/lib/services/rujukanEksternal/rujukanEksternalService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await rujukanEksternalService.konteks(params.id, actor)),
});
