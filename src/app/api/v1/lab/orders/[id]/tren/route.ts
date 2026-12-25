import { route } from "@/lib/http/route";
import { LabOrderIdParam } from "@/lib/schemas/lab/labOrder";
import { trenLabService } from "@/lib/services/lab/trenLabService";

export const GET = route({
  resource: "ancillary.lab.worklist",
  action: "read",
  scopeKunjungan: false,
  params: LabOrderIdParam,
  handler: ({ params }) => trenLabService.muat(params.id),
  aksesLog: ({ kunjunganId }) => ({ kunjunganId }),
});
