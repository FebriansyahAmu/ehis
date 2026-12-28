import { route } from "@/lib/http/route";
import { PerubahanFarmasiInput } from "@/lib/schemas/master/matriks/matriks";
import { matriksFarmasiService } from "@/lib/services/master/matriks/matriksService";

export const GET = route({
  resource: "master.mapping",
  action: "read",
  handler: () => matriksFarmasiService.muat(),
});

export const PATCH = route({
  resource: "master.mapping",
  action: "update",
  body: PerubahanFarmasiInput,
  handler: ({ body }) => matriksFarmasiService.ubah(body),
});
