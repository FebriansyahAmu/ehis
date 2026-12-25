import { route } from "@/lib/http/route";
import { CpptItemParam } from "@/lib/schemas/cppt/cppt";
import { cpptService } from "@/lib/services/cppt/cpptService";

export const GET = route({
  resource: "clinical.cppt",
  action: "read",
  params: CpptItemParam,
  handler: ({ params }) => cpptService.riwayat(params.id, params.itemId),
});
