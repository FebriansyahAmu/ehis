import { paginated, route } from "@/lib/http/route";
import { MonitoringQuery } from "@/lib/schemas/antrean/monitoring";
import { monitoringAntreanService } from "@/lib/services/antrean/monitoringService";

export const GET = route({
  resource: "antrean.monitoring",
  action: "read",
  query: MonitoringQuery,
  handler: async ({ query }) => {
    const { items, ...meta } = await monitoringAntreanService.list(query);
    return paginated(items, meta);
  },
});
