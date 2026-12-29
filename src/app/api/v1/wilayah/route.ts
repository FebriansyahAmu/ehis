import { route } from "@/lib/http/route";
import { WilayahQuery } from "@/lib/schemas/master/wilayah";
import { wilayahService } from "@/lib/services/master/wilayahService";

export const GET = route({
  resource: "master.wilayah",
  action: "read",
  query: WilayahQuery,
  handler: ({ query }) => wilayahService.list(query),
});
