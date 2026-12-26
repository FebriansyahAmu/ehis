import { route, reply } from "@/lib/http/route";
import { idPermintaan } from "@/lib/http/idPermintaan";
import { LabOrderIdParam } from "@/lib/schemas/lab/labOrder";
import { TambahanLabInput } from "@/lib/schemas/lab/tambahan";
import { tambahanLabService } from "@/lib/services/lab/tambahanLabService";

export const GET = route({
  resource: "ancillary.lab.worklist",
  action: "read",
  scopeKunjungan: false,
  params: LabOrderIdParam,
  handler: ({ params }) => tambahanLabService.muat(params.id),
  aksesLog: ({ kunjunganId }) => ({ kunjunganId }),
});

export const POST = route({
  resource: "ancillary.lab.worklist",
  action: "update",
  scopeKunjungan: false,
  params: LabOrderIdParam,
  body: TambahanLabInput,
  handler: async ({ params, body, actor, idempotencyKey }) =>
    reply(await tambahanLabService.buat(params.id, body, actor, idPermintaan(idempotencyKey)), { status: 201, message: "Pemeriksaan tambahan dibuat" }),
});
