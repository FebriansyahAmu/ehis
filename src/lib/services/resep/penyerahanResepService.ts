import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as pegawaiDal from "@/lib/dal/pegawaiDal";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import { createPenggantian, petaTroli } from "@/lib/dal/resep/troliDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { galatBatch } from "@/lib/inventory/bagiBatch";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { PROFESI_VERIFIKATOR_OBAT } from "@/lib/petugas/petugasKedua";
import { tujuanSerah } from "@/lib/petugas/tujuanBukti";
import { penerimaBoleh } from "@/lib/resep/penerima";
import { keluarSaatSerah, keTroliSaatSerah, type PemakaianTroli } from "@/lib/resep/troli";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type { FarmasiDispensingInput, PenerimaObat, ResepOrderFarmasiDTO } from "@/lib/schemas/resep/resep";
import { namaTampilPegawai, resolveActorNama } from "@/lib/services/actorName";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { keluarObatService, type ObatKeluar } from "@/lib/services/inventory/keluarObatService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import {
  listPetugas, listPetugasKedua, PENDAMPING_NARKOTIKA, petugasKeduaService, petugasKeduaWajib, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsDayKey } from "@/lib/time/rsTime";
import { rincianFarmasiService } from "./rincianFarmasiService";

type Resep = NonNullable<Awaited<ReturnType<typeof defaultDal.findByIdWithKunjungan>>>;
type Obat = Resep["items"][number];

interface PenerimaTercatat {
  penerimaJenis: PenerimaObat["jenis"];
  penerimaNama: string;
  penerimaHubungan?: string;
  penerimaPegawaiId?: string;
}

const wajib = (medan: string, pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

function pastikanObatSama(berlaku: readonly Obat[], itemIds: readonly string[]): void {
  const diperiksa = new Set(itemIds);
  if (berlaku.length === diperiksa.size && berlaku.every((i) => diperiksa.has(i.id))) return;
  throw Errors.conflict("Dokter baru saja mengubah obat di resep ini. Periksa lagi daftar obatnya sebelum diserahkan");
}

function pastikanCekGanda(berlaku: readonly Obat[], selesai: boolean | undefined, pendamping: PetugasKedua | null): void {
  if (!berlaku.some((i) => narkotikaPsikotropika(i.kategori))) return;
  if (!pendamping) throw petugasKeduaWajib(PENDAMPING_NARKOTIKA, "penyerahan narkotika dan psikotropika");
  if (!selesai) throw Errors.validation("Cek ganda narkotika dan psikotropika belum dinyatakan selesai");
}

function susunKeluar(
  berlaku: readonly Obat[], batch: FarmasiDispensingInput["batch"], troli: (obat: Obat) => PemakaianTroli, hariIni: string,
): ObatKeluar[] {
  return berlaku.map((obat) => {
    const { id, kodeObat, namaObat, kategori } = obat;
    const keluar = keluarSaatSerah(troli(obat));
    if (!narkotikaPsikotropika(kategori) || keluar === 0) return { id, kodeObat, jumlah: keluar };
    const tertulis = batch.filter((b) => b.itemId === id).map(({ batchNo, kedaluwarsa, jumlah: n }) => ({ batchNo, kedaluwarsa, jumlah: n }));
    const galat = galatBatch(tertulis, keluar, hariIni);
    if (galat) throw wajib("batch", `${namaObat}: ${galat}`);
    return { id, kodeObat, jumlah: keluar, tertulis };
  });
}

export function makePenyerahanResepService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function muat(resepId: string, tx?: Tx): Promise<Resep> {
    const resep = await dal.findByIdWithKunjungan(resepId, tx);
    if (!resep) throw Errors.notFound("Order resep tidak ditemukan");
    return resep;
  }

  async function listPendamping(resepId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    const { depoKode } = await muat(resepId);
    return listPetugasKedua(PENDAMPING_NARKOTIKA, actor, { kode: depoKode });
  }

  async function listPenerima(resepId: string, _actor: Actor): Promise<PetugasPilihanDTO[]> {
    const { kunjungan } = await muat(resepId);
    return listPetugas(PROFESI_VERIFIKATOR_OBAT, { id: kunjungan.ruanganId });
  }

  async function konfirmasiPendamping(resepId: string, input: KonfirmasiPetugasInput, actor: Actor): Promise<BuktiPetugasDTO> {
    await muat(resepId);
    return petugasKeduaService.konfirmasi(input, PENDAMPING_NARKOTIKA, tujuanSerah(resepId), actor);
  }

  async function tentukanPenerima({ kunjungan, isObatPulang }: Resep, penerima: PenerimaObat): Promise<PenerimaTercatat> {
    if (!penerimaBoleh({ unit: kunjungan.unit, isObatPulang }).includes(penerima.jenis)) {
      throw wajib("penerima", "Obat rawat inap diserahkan ke petugas ruangan. Pilih petugas yang menerimanya");
    }
    if (penerima.jenis === "Pasien") return { penerimaJenis: "Pasien", penerimaNama: kunjungan.pasien.nama };
    if (penerima.jenis === "Keluarga") {
      return { penerimaJenis: "Keluarga", penerimaNama: penerima.nama, penerimaHubungan: penerima.hubungan };
    }
    const petugas = await pegawaiDal.findById(penerima.pegawaiId);
    if (!petugas?.isActive) throw wajib("penerima", "Petugas penerima tidak ada di daftar pegawai aktif. Pilih lagi dari daftar");
    return { penerimaJenis: "Petugas", penerimaNama: namaTampilPegawai(petugas), penerimaPegawaiId: petugas.id };
  }

  async function pastikanLasa(berlaku: readonly Obat[], dikonfirmasi: boolean | undefined): Promise<void> {
    if (dikonfirmasi) return;
    const acuan = await acuanObatService.peta(berlaku.map((i) => i.kodeObat));
    if (berlaku.some((i) => acuan.get(i.kodeObat)?.lasa)) {
      throw wajib("lasaKonfirmasi", "Ada obat dengan nama atau kemasan mirip. Pastikan obatnya, lalu centang konfirmasinya");
    }
  }

  async function catat(
    resepId: string, input: FarmasiDispensingInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<ResepOrderFarmasiDTO> {
    const resep = await muat(resepId);
    if (resep.status !== "Ditelaah") throw Errors.conflict("Obat hanya bisa diserahkan dari resep yang sudah ditelaah dan disetujui");
    const [apoteker, penerima, pendamping] = await Promise.all([
      resolveActorNama(actor),
      tentukanPenerima(resep, input.penerima),
      input.buktiPendamping
        ? petugasKeduaService.terima(input.buktiPendamping, PENDAMPING_NARKOTIKA, tujuanSerah(resepId), actor)
        : null,
      pastikanLasa(resep.items.filter((i) => !i.dihentikanAt), input.lasaKonfirmasi),
    ]);
    const oleh = { authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId };

    await transaction(async (tx) => {
      const pindah = await dal.transition(resepId, ["Ditelaah"], "Selesai", tx);
      if (pindah === 0) throw Errors.conflict("Status order berubah. Muat ulang, lalu periksa lagi");
      const berlaku = (await muat(resepId, tx)).items.filter((i) => !i.dihentikanAt);
      pastikanObatSama(berlaku, input.itemIds);
      pastikanCekGanda(berlaku, input.narDoubleCheck, pendamping);

      const pemakaian = await petaTroli(berlaku.map((i) => i.id), tx);
      const troli = ({ id, jumlah }: Obat): PemakaianTroli => pemakaian.get(id) ?? { jumlah, dipakai: 0, diganti: 0, kembali: 0 };
      const keluar = susunKeluar(berlaku, input.batch, troli, rsDayKey(clock.now()));
      const batch = await keluarObatService.keluarkan(
        resep.depoKode, keluar, { refType: "RESEP_DISPENSING", refId: resepId, petugas: apoteker, actorId: actor.userId }, tx,
      );
      await tolakKembar(dal.createDispensing({
        id: permintaanId,
        resepOrderId: resepId,
        kunjunganId: resep.kunjunganId,
        edukasi: input.edukasi,
        semuaLabelDicetak: input.semuaLabelDicetak,
        lasaKonfirmasi: input.lasaKonfirmasi ?? null,
        petugas2Nar: pendamping?.nama ?? null,
        petugas2NarPegawaiId: pendamping?.pegawaiId ?? null,
        petugas2NarProfesi: pendamping?.profesi ?? null,
        petugas2NarBukti: pendamping?.bukti ?? null,
        narDoubleCheck: input.narDoubleCheck ?? null,
        ...penerima,
        apoteker,
        ...oleh,
        batch: [...batch].flatMap(([resepItemId, bagian]) =>
          bagian.map(({ kedaluwarsa, ...b }) => ({ ...b, resepItemId, kedaluwarsa: kedaluwarsa ? new Date(kedaluwarsa) : null }))),
      }, tx), "Konfirmasi petugas pendamping sudah dipakai. Minta konfirmasi sekali lagi.");

      const dikembalikanKeTroli = berlaku
        .map((obat) => ({
          kunjunganId: resep.kunjunganId, resepItemId: obat.id, namaObat: obat.namaObat, jumlah: keTroliSaatSerah(troli(obat)),
          lewat: "Resep" as const, petugas: apoteker, ...oleh,
        }))
        .filter((baris) => baris.jumlah > 0);
      if (dikembalikanKeTroli.length > 0) await createPenggantian(dikembalikanKeTroli, tx);
      await fhirOutbox.enqueueEncounterSync(resep.kunjunganId, "dispense", tx);
      await antreanKunjunganService.ikutiResep(resep.kunjunganId, actor, tx);
    });
    return rincianFarmasiService.rincian(resepId, actor);
  }

  async function serahkan(
    resepId: string, input: FarmasiDispensingInput, actor: Actor, permintaanId?: string,
  ): Promise<ResepOrderFarmasiDTO> {
    return simpanKiriman(
      () => catat(resepId, input, actor, permintaanId),
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findKirimanDispensing(id, resepId)))
        && rincianFarmasiService.rincian(resepId, actor),
    );
  }

  return { listPendamping, listPenerima, konfirmasiPendamping, serahkan };
}

export const penyerahanResepService = makePenyerahanResepService();
