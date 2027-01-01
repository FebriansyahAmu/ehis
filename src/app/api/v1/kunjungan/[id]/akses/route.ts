import { Errors } from "@/lib/errors/appError";
import { route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/kunjungan";
import { aksesKunjungan } from "@/lib/services/akses/aksesKunjunganService";

export const GET = route({
  resource: "clinical.rekammedis",
  action: "read",
  params: IdParam,
  tanpaJejak: true,
  handler: ({ kunjungan, akses }) => {
    if (!kunjungan || !akses) throw Errors.notFound("Kunjungan tidak ditemukan");
    return aksesKunjungan({ kunjungan, akses });
  },
});
