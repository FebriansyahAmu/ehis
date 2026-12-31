import { reply, route } from "@/lib/http/route";
import { BerlakukanInput, KriteriaParam } from "@/lib/schemas/master/kriteriaIntensif";
import { kriteriaIntensifService } from "@/lib/services/intensif/kriteriaIntensifService";

export const POST = route({
  resource: "master.skala",
  action: "update",
  params: KriteriaParam,
  body: BerlakukanInput,
  handler: async ({ params, body, actor }) => reply(await kriteriaIntensifService.berlakukan(params.id, body, actor), { message: "Kriteria berlaku" }),
});
