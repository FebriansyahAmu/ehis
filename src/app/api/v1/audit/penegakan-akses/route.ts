import { reply, route } from "@/lib/http/route";
import { AturPenegakanInput } from "@/lib/schemas/akses/akses";
import { penegakanAksesService } from "@/lib/services/akses/penegakanAksesService";

export const GET = route({
  resource: "audit.akses",
  action: "read",
  scopeKunjungan: false,
  handler: () => penegakanAksesService.kini(),
});

export const POST = route({
  resource: "audit.akses",
  action: "read",
  scopeKunjungan: false,
  body: AturPenegakanInput,
  handler: async ({ body, actor }) => reply(await penegakanAksesService.atur(body, actor), { message: "Pengaturan disimpan" }),
});
