import { reply, route } from "@/lib/http/route";
import { IdParam } from "@/lib/schemas/pengembalian/pengembalian";
import { KonfirmasiPetugasInput } from "@/lib/schemas/petugas/petugasPilihan";
import { pengembalianService } from "@/lib/services/pengembalian/pengembalianService";

export const GET = route({
  resource: "ancillary.farmasi.serah",
  action: "read",
  scopeKunjungan: false,
  params: IdParam,
  handler: ({ params, actor }) => pengembalianService.listSaksi(params.id, actor),
});

export const POST = route({
  resource: "ancillary.farmasi.serah",
  action: "update",
  scopeKunjungan: false,
  params: IdParam,
  body: KonfirmasiPetugasInput,
  handler: async ({ params, body, actor }) => reply(await pengembalianService.konfirmasiSaksi(params.id, body, actor), { status: 201 }),
});
