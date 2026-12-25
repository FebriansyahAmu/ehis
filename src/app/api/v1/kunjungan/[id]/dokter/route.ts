import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { listDokterKunjungan } from "@/lib/services/dokterKunjungan/dokterKunjunganService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  handler: ({ params }) => listDokterKunjungan(params.id),
});
