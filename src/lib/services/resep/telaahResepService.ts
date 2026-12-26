import { alergiObat } from "@/lib/alergi/cocokAlergi";
import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tandaiAlergi } from "@/lib/resep/butirAlergi";
import type { AlergiDitelaahDTO, FarmasiTelaahInput, ResepOrderFarmasiDTO } from "@/lib/schemas/resep/resep";
import { resolveActorNama } from "@/lib/services/actorName";
import { alergiPasienService } from "@/lib/services/alergi/alergiPasienService";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { fungsiGinjalService } from "@/lib/services/ginjal/fungsiGinjalService";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import { rincianFarmasiService } from "./rincianFarmasiService";

type Resep = NonNullable<Awaited<ReturnType<typeof defaultDal.findByIdWithKunjungan>>>;

interface Pemeriksaan {
  cocok: AlergiDitelaahDTO[];
  adaLasa: boolean;
}

const wajib = (medan: string, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

function periksaPersetujuan({ cocok: [pertama], adaLasa }: Pemeriksaan, { alasanAlergi, lasaKonfirmasi }: FarmasiTelaahInput): void {
  if (pertama && !alasanAlergi) {
    throw wajib("alasanAlergi", `Pasien alergi ${pertama.allergen}. Tulis alasan ${pertama.namaObat} tetap diberikan, atau kembalikan resepnya`);
  }
  if (adaLasa && !lasaKonfirmasi) {
    throw wajib("lasaKonfirmasi", "Ada obat dengan nama atau kemasan mirip. Pastikan obatnya, lalu centang konfirmasinya");
  }
}

export function makeTelaahResepService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function muatPemeriksaan({ items, kunjungan }: Resep): Promise<Pemeriksaan> {
    const berlaku = items.filter((i) => !i.dihentikanAt);
    const [acuan, alergi] = await Promise.all([
      acuanObatService.peta(berlaku.map((i) => i.kodeObat)),
      alergiPasienService.muat(kunjungan.patientId),
    ]);
    const cocok = berlaku.flatMap((i) =>
      alergiObat({ nama: i.namaObat, zatAktif: acuan.get(i.kodeObat)?.zatAktif }, alergi.daftar)
        .map(({ alergi: { allergen }, dasar }) => ({ namaObat: i.namaObat, allergen, dasar })));
    return { cocok, adaLasa: berlaku.some((i) => !!acuan.get(i.kodeObat)?.lasa) };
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
    const [apoteker, pemeriksaan, { ginjal }] = await Promise.all([
      resolveActorNama(actor),
      muatPemeriksaan(resep),
      fungsiGinjalService.muat({ kunjunganId, patientId, tanggalLahir: pasien.tanggalLahir, gender: pasien.gender }),
    ]);

    if (disetujui) periksaPersetujuan(pemeriksaan, input);
    const { cocok } = pemeriksaan;
    const adaAlergi = cocok.length > 0;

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
        lulusKlinis: input.lulusKlinis && !adaAlergi,
        answers: adaAlergi ? tandaiAlergi(input.answers) : input.answers,
        substitusi: input.substitusi ?? null,
        justifikasiNonFormularium: input.justifikasiNonFormularium ?? null,
        lasaKonfirmasi: input.lasaKonfirmasi ?? null,
        alergi: disetujui && adaAlergi ? cocok : null,
        alasanAlergi: disetujui && adaAlergi ? input.alasanAlergi : null,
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
