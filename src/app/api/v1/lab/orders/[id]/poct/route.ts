import { route } from "@/lib/http/route";
import { LabOrderIdParam } from "@/lib/schemas/lab/labOrder";
import { poctService } from "@/lib/services/lab/poctService";

export const GET = route({
  resource: "ancillary.lab.worklist",
  action: "read",
  scopeKunjungan: false,
  params: LabOrderIdParam,
  handler: ({ params, actor }) => poctService.listUntukOrder(params.id, actor),
  aksesLog: ({ kunjunganId }) => ({ kunjunganId }),
});
