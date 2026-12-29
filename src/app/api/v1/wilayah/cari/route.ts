import { route } from "@/lib/http/route";
import { CariWilayahQuery } from "@/lib/schemas/master/wilayah";
import { wilayahService } from "@/lib/services/master/wilayahService";

export const GET = route({
  resource: "master.wilayah",
  action: "read",
  query: CariWilayahQuery,
  handler: ({ query }) => wilayahService.cari(query),
});
