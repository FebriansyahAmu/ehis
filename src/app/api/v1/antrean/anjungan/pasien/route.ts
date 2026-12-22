import { route } from "@/lib/http/route";
import { IdentitasPasienInput } from "@/lib/schemas/antrean/anjungan";
import { anjunganService } from "@/lib/services/antrean/anjunganService";

export const POST = route({
  resource: "antrean.anjungan",
  action: "read",
  body: IdentitasPasienInput,
  handler: ({ body, actor }) => anjunganService.periksaPasien(body, actor),
});
