import { route } from "@/lib/http/route";
import { KirimUlangInput } from "@/lib/schemas/antrean/monitoring";
import { monitoringAntreanService } from "@/lib/services/antrean/monitoringService";

export const POST = route({
  resource: "antrean.monitoring",
  action: "update",
  body: KirimUlangInput,
  handler: ({ body }) => monitoringAntreanService.kirimUlang(body),
});
