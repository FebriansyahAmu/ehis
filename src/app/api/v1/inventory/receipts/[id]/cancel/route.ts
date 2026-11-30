// REST: /api/v1/inventory/receipts/:id/cancel — batalkan draf penerimaan (belum memengaruhi stok).
// RBAC: `inventory.pengiriman:update`. Sudah dibatalkan = idempoten; sudah diposting = 409.

import { route, reply } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/inventory/receipt";
import { receiptService } from "@/lib/services/inventory/receiptService";

export const POST = route({
  resource: "inventory.pengiriman",
  action: "update",
  params: IdParam,
  handler: async ({ params, actor }) => reply(await receiptService.cancel(params.id, actor), { message: "Penerimaan dibatalkan" }),
});
