// REST: GET /api/v1/rad/orders/:id/kontras — skrining, pemberian, reaksi kontras pasien, alergi, dan kreatinin.
// RBAC ancillary.rad.worklist:read; lintas-kunjungan → scopeKunjungan:false. Dicatat di log akses rekam medis.

import { route, reply } from "@/lib/http/route";
import { RadOrderIdParam } from "@/lib/schemas/rad/radOrder";
import { kontrasService } from "@/lib/services/rad/kontrasService";

export const GET = route({
  resource: "ancillary.rad.worklist",
  action: "read",
  scopeKunjungan: false,
  params: RadOrderIdParam,
  handler: async ({ params, actor }) => reply(await kontrasService.get(params.id, actor)),
  aksesLog: (k) => ({ kunjunganId: k.kunjunganId }),
});
