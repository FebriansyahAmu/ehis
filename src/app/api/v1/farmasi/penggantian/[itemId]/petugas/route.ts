import { reply, route } from "@/lib/http/route";
import { KonfirmasiPetugasInput } from "@/lib/schemas/petugas/petugasPilihan";
import { PenggantianParams } from "@/lib/schemas/resep/penggantian";
import { penggantianTroliService } from "@/lib/services/resep/penggantianTroliService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  params: PenggantianParams,
  handler: ({ params, actor }) => penggantianTroliService.listPendamping(params.itemId, actor),
});

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: PenggantianParams,
  body: KonfirmasiPetugasInput,
  handler: async ({ params, body, actor }) =>
    reply(await penggantianTroliService.konfirmasiPendamping(params.itemId, body, actor), { status: 201 }),
});
