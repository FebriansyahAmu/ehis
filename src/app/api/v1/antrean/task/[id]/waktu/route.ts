import { reply, route } from "@/lib/http/route";
import { KoreksiWaktuInput } from "@/lib/schemas/antrean/monitoring";
import { IdParam } from "@/lib/schemas/antrean/nilai";
import { monitoringAntreanService } from "@/lib/services/antrean/monitoringService";

export const PATCH = route({
  resource: "antrean.monitoring",
  action: "update",
  params: IdParam,
  body: KoreksiWaktuInput,
  handler: async ({ params, body, actor }) => {
    await monitoringAntreanService.koreksiWaktu(params.id, body, actor);
    return reply({ id: params.id }, { message: "Waktu task diperbarui" });
  },
});
