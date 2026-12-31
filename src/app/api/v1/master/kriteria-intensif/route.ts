import { reply, route } from "@/lib/http/route";
import { BuatDrafInput } from "@/lib/schemas/master/kriteriaIntensif";
import { kriteriaIntensifService } from "@/lib/services/intensif/kriteriaIntensifService";

export const GET = route({
  resource: "master.skala",
  action: "read",
  handler: () => kriteriaIntensifService.daftar(),
});

export const POST = route({
  resource: "master.skala",
  action: "create",
  body: BuatDrafInput,
  handler: async ({ body, actor }) => reply(await kriteriaIntensifService.buatDraf(body, actor), { status: 201, message: "Draf kriteria dibuat" }),
});
