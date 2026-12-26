import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as defaultDal from "@/lib/dal/mar/marDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatPemberian, kunciDosis, perluSumber } from "@/lib/mar/jadwalMar";
import { MarShift, MarStatus, type MarDTO, type MarEntryDTO, type MarEntryInput, type MarObatDTO } from "@/lib/schemas/mar/mar";
import type { PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { resolveActorNama } from "@/lib/services/actorName";
import {
  listPetugasKedua, pastikanPetugasKedua, petugasKeduaWajib, VERIFIKATOR_OBAT, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsJamDinding } from "@/lib/time/rsTime";
import { susunObatMar, tampilDiMar } from "./obatMar";

const toEntryDTO = (e: defaultDal.MarEntryEntity): MarEntryDTO => ({
  id: e.id,
  resepItemId: e.resepItemId,
  tanggal: e.tanggal,
  shift: MarShift.parse(e.shift),
  jadwal: e.jadwal,
  status: MarStatus.parse(e.status),
  waktuPemberian: e.waktuPemberian ?? undefined,
  sumberObat: e.sumberObat ?? undefined,
  perawat: e.perawat || undefined,
  perawat2: e.perawat2 || undefined,
  perawat2Id: e.perawat2PegawaiId ?? undefined,
  catatan: e.catatan || undefined,
});

function periksaPemberian(input: MarEntryInput, obat: MarObatDTO, kini: string, verifikator: PetugasKedua | null): void {
  const galat = galatPemberian(input, obat, kini);
  if (galat) throw Errors.validation(galat);
  if (input.status !== "Diberikan") return;
  if (input.waktuPemberian && perluSumber(obat, input, input.waktuPemberian) && !input.sumberObat) {
    throw Errors.validation("Obat ini belum diserahkan Farmasi pada jam itu. Pilih dari mana obatnya diambil");
  }
  if (obat.isHAM && !verifikator) throw petugasKeduaWajib(VERIFIKATOR_OBAT, "pemberian obat High Alert");
}

export function makeMarService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function muatKunjungan(kunjunganId: string) {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  async function get(kunjunganId: string, _actor: Actor): Promise<MarDTO> {
    await muatKunjungan(kunjunganId);
    const [resep, baris] = await Promise.all([resepDal.listUntukMar(kunjunganId), dal.listEntries(kunjunganId)]);
    const terakhir = new Map(baris.map(toEntryDTO).map((e) => [kunciDosis(e), e]));
    const tercatat = new Set(baris.map((e) => e.resepItemId));
    return {
      kini: rsJamDinding(clock.now()),
      items: susunObatMar(resep).filter((o) => tampilDiMar(o, tercatat)),
      entries: [...terakhir.values()],
    };
  }

  async function listVerifikator(kunjunganId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    const { ruanganId } = await muatKunjungan(kunjunganId);
    return listPetugasKedua(VERIFIKATOR_OBAT, actor, { id: ruanganId });
  }

  async function addEntry(
    kunjunganId: string, input: MarEntryInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<MarEntryDTO> {
    await muatKunjungan(kunjunganId);
    const diberikan = input.status === "Diberikan";
    const [perawat, verifikator] = await Promise.all([
      resolveActorNama(actor),
      diberikan && input.verifikatorId ? pastikanPetugasKedua(input.verifikatorId, VERIFIKATOR_OBAT, actor) : null,
    ]);
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const obat = susunObatMar(await resepDal.listUntukMar(kunjunganId, tx)).find((o) => o.id === input.resepItemId);
      if (!obat) throw Errors.notFound("Obat tidak ditemukan pada resep kunjungan ini");
      const dosis = { kunjunganId, resepItemId: obat.id, tanggal: input.tanggal, shift: input.shift, jadwal: input.jadwal };
      const terakhir = await dal.entriTerakhir(dosis, tx);
      if (terakhir && terakhir.id === permintaanId) return toEntryDTO(terakhir);
      periksaPemberian({ ...input, menggantikan: terakhir?.id }, obat, rsJamDinding(clock.now()), verifikator);
      if (terakhir && terakhir.id !== input.menggantikan) {
        throw Errors.conflict(`Pukul ${input.jadwal} sudah dicatat oleh ${terakhir.perawat}. Buka catatan itu bila ingin mengubahnya.`);
      }
      return toEntryDTO(await dal.createEntry({
        ...dosis,
        id: permintaanId,
        namaObat: obat.namaObat,
        dosis: obat.dosis,
        rute: obat.rute,
        status: input.status,
        waktuPemberian: diberikan ? input.waktuPemberian : null,
        sumberObat: diberikan ? input.sumberObat ?? null : null,
        perawat,
        perawat2: verifikator?.nama ?? "",
        perawat2PegawaiId: verifikator?.pegawaiId ?? null,
        catatan: input.catatan ?? "",
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx));
    });
  }

  return { get, listVerifikator, addEntry };
}

export const marService = makeMarService();
