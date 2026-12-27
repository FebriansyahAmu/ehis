import { route } from "@/lib/http/route";
import { PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";
import { matriksLayananService } from "@/lib/services/master/layananUnit/matriksLayananService";

export const GET = route({
  resource: "master.mapping",
  action: "read",
  handler: () => matriksLayananService.muat(),
});

export const PATCH = route({
  resource: "master.mapping",
  action: "update",
  body: PerubahanLayananInput,
  handler: ({ body }) => matriksLayananService.ubah(body),
});
