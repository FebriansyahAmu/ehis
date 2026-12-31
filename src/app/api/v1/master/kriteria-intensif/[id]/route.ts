import { reply, route } from "@/lib/http/route";
import { HapusDrafInput, KriteriaParam, SimpanDrafInput } from "@/lib/schemas/master/kriteriaIntensif";
import { kriteriaIntensifService } from "@/lib/services/intensif/kriteriaIntensifService";

export const GET = route({
  resource: "master.skala",
  action: "read",
  params: KriteriaParam,
  handler: ({ params }) => kriteriaIntensifService.ambil(params.id),
});

export const PUT = route({
  resource: "master.skala",
  action: "update",
  params: KriteriaParam,
  body: SimpanDrafInput,
  handler: async ({ params, body, actor }) => reply(await kriteriaIntensifService.simpanDraf(params.id, body, actor), { message: "Draf disimpan" }),
});

export const DELETE = route({
  resource: "master.skala",
  action: "delete",
  params: KriteriaParam,
  body: HapusDrafInput,
  handler: async ({ params, body, actor }) => reply(await kriteriaIntensifService.hapusDraf(params.id, body, actor), { message: "Draf dihapus" }),
});
