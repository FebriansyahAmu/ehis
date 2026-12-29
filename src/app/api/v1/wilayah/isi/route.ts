import { route } from "@/lib/http/route";
import { IsiWilayahQuery } from "@/lib/schemas/master/wilayah";
import { wilayahService } from "@/lib/services/master/wilayahService";

export const GET = route({
  resource: "master.wilayah",
  action: "read",
  query: IsiWilayahQuery,
  handler: ({ query }) => wilayahService.isi(query),
});
