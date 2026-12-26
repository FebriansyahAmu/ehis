import type { Actor } from "@/lib/auth/actor";
import { bisaMenandatangani } from "@/lib/auth/penandaTangan";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { batasDurasi, perpanjang } from "@/lib/resep/obatBerjalan";
import type {
  HentiObatInput, HentiObatParams, InstruksiObatDTO, InstruksiObatInput, InstruksiObatParams, LanjutObatInput, ResepOrderDTO,
} from "@/lib/schemas/resep/resep";
import { resolveActorNama } from "@/lib/services/actorName";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { penilaiBatas } from "@/lib/services/obat/batasObatService";
import { hentikanDalam, identitasInstruksi, pastikanMasihBerjalan, type PemberiInstruksi } from "./hentiObat";
import { toInstruksiDTO, toResepDTO } from "./resepDto";

type Resep = defaultDal.ResepOrderEntity;
type Obat = Resep["items"][number];

const TIDAK_ADA = "Obat tidak ditemukan pada resep kunjungan ini";

export function makeInstruksiObatService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function kunci(resepId: string, kunjunganId: string, itemId: string, tx: Tx): Promise<{ resep: Resep; obat: Obat }> {
    const resep = await dal.kunci(resepId, kunjunganId, tx);
    const obat = resep?.items.find((i) => i.id === itemId);
    if (!resep || !obat) throw Errors.notFound(TIDAK_ADA);
    return { resep, obat };
  }

  async function dokterMasuk(actor: Actor): Promise<PemberiInstruksi> {
    if (!bisaMenandatangani(actor)) throw Errors.forbidden("Obat hanya bisa dihentikan atau dilanjutkan oleh dokter");
    const nama = await resolveActorNama(actor);
    return { sumber: "Langsung", dokter: nama, dokterPegawaiId: actor.pegawaiId, pencatat: nama };
  }

  async function segarkan(resep: Resep, tx: Tx): Promise<ResepOrderDTO> {
    const segar = await dal.findById(resep.id, tx);
    if (!segar) throw Errors.notFound("Resep tidak ditemukan");
    return toResepDTO(segar, { batas: await penilaiBatas(segar.items.map((i) => i.kodeObat), tx) });
  }

  function lanjutkanDalam(tx: Tx, resep: Resep, obat: Obat, hari: number, pemberi: PemberiInstruksi, actor: Actor, id?: string) {
    pastikanMasihBerjalan(resep, obat);
    const kini = clock.now();
    const diperpanjang = obat.instruksi.findLast((i) => i.jenis === "Lanjut")?.berlakuSampai;
    return dal.createInstruksi({
      id,
      kunjunganId: resep.kunjunganId,
      resepItemId: obat.id,
      jenis: "Lanjut",
      berlakuSampai: perpanjang(batasDurasi(resep.createdAt, obat.durasiHari, diperpanjang), hari, kini),
      ...identitasInstruksi(pemberi, actor, kini),
    }, tx);
  }

  async function hentikan(
    { id: kunjunganId, resepId, itemId }: HentiObatParams, input: HentiObatInput, actor: Actor,
  ): Promise<ResepOrderDTO> {
    const pemberi = await dokterMasuk(actor);
    return transaction(async (tx) => {
      const { resep, obat } = await kunci(resepId, kunjunganId, itemId, tx);
      const kirimanUlang = obat.dihentikanAt && obat.dihentikanUserId === actor.userId && obat.alasanHenti === input.alasan;
      if (!kirimanUlang) await hentikanDalam(tx, resep, obat, input, pemberi, actor, clock.now());
      return segarkan(resep, tx);
    });
  }

  async function lanjutkan(
    { id: kunjunganId, resepId, itemId }: HentiObatParams, { hari }: LanjutObatInput, actor: Actor, permintaanId?: string,
  ): Promise<ResepOrderDTO> {
    const pemberi = await dokterMasuk(actor);
    return transaction(async (tx) => {
      const { resep, obat } = await kunci(resepId, kunjunganId, itemId, tx);
      if (!permintaanId || !obat.instruksi.some((i) => i.id === permintaanId)) {
        await lanjutkanDalam(tx, resep, obat, hari, pemberi, actor, permintaanId);
      }
      return segarkan(resep, tx);
    });
  }

  async function terapkan(kunjunganId: string, input: InstruksiObatInput, actor: Actor, permintaanId?: string): Promise<InstruksiObatDTO> {
    const [pencatat, dokter] = await Promise.all([
      resolveActorNama(actor),
      pastikanDokter(input.dokterId, "Pemberi instruksi", "dokterId"),
    ]);
    const pemberi: PemberiInstruksi = { sumber: input.sumber, dokter: dokter.nama, dokterPegawaiId: dokter.pegawaiId, pencatat };
    return transaction(async (tx) => {
      const resepId = await dal.findResepIdByItem(input.resepItemId, tx);
      if (!resepId) throw Errors.notFound(TIDAK_ADA);
      const { resep, obat } = await kunci(resepId, kunjunganId, input.resepItemId, tx);
      return toInstruksiDTO(
        input.jenis === "Lanjut"
          ? await lanjutkanDalam(tx, resep, obat, input.hari, pemberi, actor, permintaanId)
          : await hentikanDalam(tx, resep, obat, { id: permintaanId, alasan: input.alasan, catatan: input.catatan }, pemberi, actor, clock.now()),
      );
    });
  }

  async function catat(kunjunganId: string, input: InstruksiObatInput, actor: Actor, permintaanId?: string): Promise<InstruksiObatDTO> {
    return simpanKiriman(
      () => terapkan(kunjunganId, input, actor, permintaanId),
      async () => {
        const tersimpan = await kirimanMilik(permintaanId, actor, (id) => dal.findInstruksi(id, kunjunganId));
        return tersimpan && toInstruksiDTO(tersimpan);
      },
    );
  }

  async function konfirmasi({ id: kunjunganId, instruksiId }: InstruksiObatParams, actor: Actor): Promise<InstruksiObatDTO> {
    const instruksi = await dal.findInstruksi(instruksiId, kunjunganId);
    if (!instruksi) throw Errors.notFound("Instruksi tidak ditemukan");
    if (!actor.pegawaiId || instruksi.dokterPegawaiId !== actor.pegawaiId) {
      throw Errors.forbidden(`Instruksi ini hanya bisa dikonfirmasi oleh ${instruksi.dokter}`);
    }
    if (!instruksi.dikonfirmasiAt) await dal.konfirmasiInstruksi(instruksiId, clock.now(), actor.userId);
    const segar = await dal.findInstruksi(instruksiId, kunjunganId);
    return toInstruksiDTO(segar ?? instruksi);
  }

  return { hentikan, lanjutkan, catat, konfirmasi };
}

export const instruksiObatService = makeInstruksiObatService();
