import { alergiObat } from "@/lib/alergi/cocokAlergi";
import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { AlergiDitelaahDTO, FarmasiTelaahInput, ResepOrderFarmasiDTO } from "@/lib/schemas/resep/resep";
import { resolveActorNama } from "@/lib/services/actorName";
import { alergiPasienService } from "@/lib/services/alergi/alergiPasienService";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { fungsiGinjalService } from "@/lib/services/ginjal/fungsiGinjalService";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import { rincianFarmasiService } from "./rincianFarmasiService";

type Resep = NonNullable<Awaited<ReturnType<typeof defaultDal.findByIdWithKunjungan>>>;

const wajib = (medan: string, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

export function makeTelaahResepService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function periksaPersetujuan(
    { items, kunjungan }: Resep, { alasanAlergi, lasaKonfirmasi }: FarmasiTelaahInput,
  ): Promise<AlergiDitelaahDTO[]> {
    const berlaku = items.filter((i) => !i.dihentikanAt);
    const [acuan, alergi] = await Promise.all([
      acuanObatService.peta(berlaku.map((i) => i.kodeObat)),
      alergiPasienService.muat(kunjungan.patientId),
    ]);
    const cocok = berlaku.flatMap((i) =>
      alergiObat({ nama: i.namaObat, zatAktif: acuan.get(i.kodeObat)?.zatAktif }, alergi.daftar)
        .map(({ alergi: { allergen }, dasar }) => ({ namaObat: i.namaObat, allergen, dasar })));
    if (cocok.length > 0 && !alasanAlergi) {
      throw wajib("alasanAlergi", `Pasien alergi ${cocok[0].allergen}. Tulis alasan ${cocok[0].namaObat} tetap diberikan, atau kembalikan resepnya`);
    }
    if (!lasaKonfirmasi && berlaku.some((i) => acuan.get(i.kodeObat)?.lasa)) {
      throw wajib("lasaKonfirmasi", "Ada obat dengan nama atau kemasan mirip. Pastikan obatnya, lalu centang konfirmasinya");
    }
    return cocok;
  }

  async function catat(
    resepId: string, input: FarmasiTelaahInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<ResepOrderFarmasiDTO> {
    const resep = await dal.findByIdWithKunjungan(resepId);
    if (!resep) throw Errors.notFound("Order resep tidak ditemukan");
    if (resep.status !== "Diterima") throw Errors.conflict("Telaah hanya untuk order yang sudah diterima Farmasi");
    const disetujui = input.result === "Disetujui";
    if (!disetujui && !input.alasanKembali) throw wajib("alasanKembali", "Alasan pengembalian wajib diisi");
    const { kunjunganId, kunjungan: { patientId, pasien } } = resep;
    const [apoteker, alergi, { ginjal }] = await Promise.all([
      resolveActorNama(actor),
      disetujui ? periksaPersetujuan(resep, input) : [],
      fungsiGinjalService.muat({ kunjunganId, patientId, tanggalLahir: pasien.tanggalLahir, gender: pasien.gender }),
    ]);

    await transaction(async (tx) => {
      const pindah = await dal.transition(resepId, ["Diterima"], disetujui ? "Ditelaah" : "Dikembalikan", tx);
      if (pindah === 0) throw Errors.conflict("Status order berubah. Muat ulang, lalu periksa lagi");
      await dal.createTelaah({
        id: permintaanId,
        resepOrderId: resepId,
        kunjunganId,
        hasil: input.result,
        alasanKembali: input.alasanKembali ?? null,
        catatan: input.catatan ?? null,
        lulusAdministrasi: input.lulusAdministrasi,
        lulusFarmasetik: input.lulusFarmasetik,
        lulusKlinis: input.lulusKlinis,
        answers: input.answers,
        substitusi: input.substitusi ?? null,
        justifikasiNonFormularium: input.justifikasiNonFormularium ?? null,
        lasaKonfirmasi: input.lasaKonfirmasi ?? null,
        alergi: alergi.length > 0 ? alergi : null,
        alasanAlergi: alergi.length > 0 ? input.alasanAlergi : null,
        fungsiGinjal: ginjal,
        apoteker,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
      await antreanKunjunganService.ikutiResep(kunjunganId, actor, tx);
    });
    return rincianFarmasiService.rincian(resepId, actor);
  }

  async function telaah(
    resepId: string, input: FarmasiTelaahInput, actor: Actor, permintaanId?: string,
  ): Promise<ResepOrderFarmasiDTO> {
    return simpanKiriman(
      () => catat(resepId, input, actor, permintaanId),
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findKirimanTelaah(id, resepId)))
        && rincianFarmasiService.rincian(resepId, actor),
    );
  }

  return { telaah };
}

export const telaahResepService = makeTelaahResepService();
