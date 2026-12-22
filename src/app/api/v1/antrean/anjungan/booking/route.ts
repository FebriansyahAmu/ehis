import { route } from "@/lib/http/route";
import { KodebookingInput } from "@/lib/schemas/antrean/anjungan";
import { anjunganService } from "@/lib/services/antrean/anjunganService";

export const POST = route({
  resource: "antrean.anjungan",
  action: "read",
  body: KodebookingInput,
  handler: ({ body, actor }) => anjunganService.booking(body, actor),
});
