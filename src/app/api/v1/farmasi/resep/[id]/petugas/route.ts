import { reply, route } from "@/lib/http/route";
import { KonfirmasiPetugasInput } from "@/lib/schemas/petugas/petugasPilihan";
import { FarmasiResepIdParam } from "@/lib/schemas/resep/resep";
import { penyerahanResepService } from "@/lib/services/resep/penyerahanResepService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  handler: ({ params, actor }) => penyerahanResepService.listPendamping(params.id, actor),
});

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: FarmasiResepIdParam,
  body: KonfirmasiPetugasInput,
  handler: async ({ params, body, actor }) => reply(await penyerahanResepService.konfirmasiPendamping(params.id, body, actor), { status: 201 }),
});
