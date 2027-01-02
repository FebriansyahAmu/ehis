import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as defaultDal from "@/lib/dal/mar/marDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { buatJadwalMar, kunciDosis, waktuNyata, type JadwalMar } from "@/lib/mar/jadwalMar";
import { galatPemakaian, keperluanPetugasKedua, obatTerpakai, perluJumlah, type CaraBuang } from "@/lib/mar/sisaObat";
import { lewatVena } from "@/lib/obat/lewatVena";
import { tujuanDosis } from "@/lib/petugas/tujuanBukti";
import {
  MarShift, MarStatus, type KonfirmasiDosisInput, type MarDTO, type MarEntryDTO, type MarEntryInput, type MarObatDTO, type SisaObatInput,
  type TempatObatDTO, type TempatObatQuery,
} from "@/lib/schemas/mar/mar";
import type { BuktiPetugasDTO, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import { muatPenilaiBatas } from "@/lib/services/obat/batasObatService";
import {
  listPetugasKedua, petugasKeduaService, petugasKeduaWajib, VERIFIKATOR_OBAT, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { tambahHari } from "@/lib/sep/pulangSep";
import { muatAturanShift } from "@/lib/services/shift/shiftService";
import { parseClientDateTime, rsJamDinding } from "@/lib/time/rsTime";
import { sesuaikanCairanObat } from "./cairanObat";
import { susunObatMar, tampilDiMar } from "./obatMar";
import { stokRuanganService } from "./stokRuanganService";

function toSisa({ sisa, sisaJumlah, sisaSatuan, sisaCara }: defaultDal.MarEntryEntity): SisaObatInput | undefined {
  if (sisa === "Habis") return { jenis: "Habis" };
  if (sisa !== "Dibuang") return undefined;
  return { jenis: "Dibuang", jumlah: Number(sisaJumlah), satuan: sisaSatuan ?? "", cara: sisaCara as CaraBuang };
}

const toBatch = ({ batch: [b] }: Pick<defaultDal.MarEntryEntity, "batch">): MarEntryDTO["batch"] =>
  b && { batchNo: b.batchNo, kedaluwarsa: b.kedaluwarsa?.toISOString().slice(0, 10) ?? null };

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
  jumlah: e.jumlah ?? undefined,
  tempat: e.tempatId ? { id: e.tempatId, nama: e.tempatNama ?? "" } : undefined,
  batch: toBatch(e),
  sisa: toSisa(e),
  volume: e.cairan[0]?.volume,
  catatan: e.catatan || undefined,
});

function periksaPemberian(
  input: MarEntryInput, obat: MarObatDTO, { jadwal, kini, petugasKedua }: { jadwal: JadwalMar; kini: string; petugasKedua: PetugasKedua | null },
): void {
  const galat = jadwal.galatPemberian(input, obat, kini);
  if (galat) throw Errors.validation(galat);
  if (obatTerpakai(input) && !input.sumberObat && jadwal.perluSumber(obat, input, input.waktuPemberian ?? input.jadwal)) {
    throw Errors.validation("Obat ini belum diserahkan Farmasi pada jam itu. Pilih dari mana obatnya diambil");
  }
  if (input.volume !== undefined && (input.status !== "Diberikan" || !lewatVena(obat.rute))) {
    throw Errors.validation("Volume cairan hanya untuk obat lewat vena yang diberikan");
  }
  const { jumlah, batch, sisa, catatan } = galatPemakaian(input, obat);
  const kurang = sisa ?? jumlah ?? batch ?? catatan;
  if (kurang) throw Errors.validation(kurang);
  const keperluan = keperluanPetugasKedua(input, obat);
  if (keperluan && !petugasKedua) throw petugasKeduaWajib(VERIFIKATOR_OBAT, keperluan);
}

const dataSisa = (sisa: SisaObatInput | undefined) => ({
  sisa: sisa?.jenis ?? null,
  sisaJumlah: sisa?.jenis === "Dibuang" ? sisa.jumlah : null,
  sisaSatuan: sisa?.jenis === "Dibuang" ? sisa.satuan : null,
  sisaCara: sisa?.jenis === "Dibuang" ? sisa.cara : null,
});

const OBAT_TIDAK_ADA = "Obat tidak ditemukan pada resep kunjungan ini";

export function makeMarService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function muatKunjungan(kunjunganId: string) {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  async function muatObat(kunjunganId: string, tx?: Tx): Promise<MarObatDTO[]> {
    const resep = await resepDal.listUntukMar(kunjunganId, tx);
    const acuan = await acuanObatService.peta(resep.flatMap((o) => o.items.map((i) => i.kodeObat)), tx);
    return susunObatMar(resep, { acuan, kini: clock.now(), nilaiBatas: await muatPenilaiBatas(acuan, tx) });
  }

  async function get(kunjunganId: string, _actor: Actor): Promise<MarDTO> {
    await muatKunjungan(kunjunganId);
    const [obat, baris, aturanShift] = await Promise.all([muatObat(kunjunganId), dal.listEntries(kunjunganId), muatAturanShift()]);
    const terakhir = new Map(baris.map(toEntryDTO).map((e) => [kunciDosis(e), e]));
    const tercatat = new Set(baris.map((e) => e.resepItemId));
    return {
      kini: rsJamDinding(clock.now()),
      aturanShift,
      items: obat.filter((o) => tampilDiMar(o, tercatat)),
      entries: [...terakhir.values()],
    };
  }

  async function dosisTerakhir(
    kunjunganId: string, input: MarEntryInput, tx: Tx,
  ): Promise<defaultDal.MarEntryEntity | undefined> {
    const tanggal = waktuNyata(input, input.jadwal).slice(0, 10);
    const calon = await dal.listDosis({ ...input, kunjunganId }, [tanggal, tambahHari(tanggal, -1)], tx);
    return calon.find((e) => kunciDosis(toEntryDTO(e)) === kunciDosis(input));
  }

  async function listTempat(kunjunganId: string, { resepItemId }: TempatObatQuery, _actor: Actor): Promise<TempatObatDTO[]> {
    const resep = await resepDal.listUntukMar(kunjunganId);
    const obat = resep.flatMap((o) => o.items).find((i) => i.id === resepItemId);
    if (!obat) throw Errors.notFound(OBAT_TIDAK_ADA);
    return stokRuanganService.daftar(kunjunganId, obat.kodeObat);
  }

  async function listPetugas(kunjunganId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    const { ruanganId } = await muatKunjungan(kunjunganId);
    return listPetugasKedua(VERIFIKATOR_OBAT, actor, { id: ruanganId });
  }

  async function konfirmasiPetugas(kunjunganId: string, input: KonfirmasiDosisInput, actor: Actor): Promise<BuktiPetugasDTO> {
    await muatKunjungan(kunjunganId);
    return petugasKeduaService.konfirmasi(input, VERIFIKATOR_OBAT, tujuanDosis({ ...input, kunjunganId }), actor);
  }

  async function catat(
    kunjunganId: string, input: MarEntryInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<MarEntryDTO> {
    await muatKunjungan(kunjunganId);
    const terpakai = obatTerpakai(input);
    const [perawat, aturanShift, petugasKedua] = await Promise.all([
      resolveActorNama(actor),
      muatAturanShift(),
      terpakai && input.buktiPetugas
        ? petugasKeduaService.terima(input.buktiPetugas, VERIFIKATOR_OBAT, tujuanDosis({ ...input, kunjunganId }), actor)
        : null,
    ]);
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const obat = (await muatObat(kunjunganId, tx)).find((o) => o.id === input.resepItemId);
      if (!obat) throw Errors.notFound(OBAT_TIDAK_ADA);
      const jadwal = buatJadwalMar(aturanShift);
      const terakhir = await dosisTerakhir(kunjunganId, input, tx);
      periksaPemberian({ ...input, menggantikan: terakhir?.id }, obat, { jadwal, kini: rsJamDinding(clock.now()), petugasKedua });
      if (terakhir && terakhir.id !== input.menggantikan) {
        throw Errors.conflict(`Pukul ${input.jadwal} sudah dicatat oleh ${terakhir.perawat}. Buka catatan itu bila ingin mengubahnya.`);
      }
      const ambilJumlah = perluJumlah(input);
      const tempat = ambilJumlah ? await stokRuanganService.pilih({ kunjunganId, obat, input, sebelumnya: terakhir ?? null }, tx) : null;
      const entri = await tolakKembar(dal.createEntry({
        id: permintaanId,
        kunjunganId,
        resepItemId: obat.id,
        tanggal: terakhir?.tanggal ?? input.tanggal,
        shift: terakhir?.shift ?? input.shift,
        jadwal: input.jadwal,
        namaObat: obat.namaObat,
        dosis: obat.dosis,
        rute: obat.rute,
        status: input.status,
        waktuPemberian: input.status === "Diberikan" ? input.waktuPemberian : null,
        sumberObat: terpakai ? input.sumberObat ?? null : null,
        jumlah: ambilJumlah ? input.jumlah ?? null : null,
        tempatId: tempat?.id ?? null,
        tempatNama: tempat?.nama ?? null,
        ...dataSisa(obat.narkotika ? input.sisa : undefined),
        perawat,
        perawat2: petugasKedua?.nama ?? "",
        perawat2PegawaiId: petugasKedua?.pegawaiId ?? null,
        perawat2Bukti: petugasKedua?.bukti ?? null,
        catatan: input.catatan ?? "",
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx), "Konfirmasi petugas kedua sudah dipakai. Minta konfirmasi sekali lagi.");
      const batch = tempat ? input.batch : undefined;
      await stokRuanganService.sesuaikan({ entri, sebelumnya: terakhir ?? null, obat, batch, petugas: perawat, actor }, tx);
      const volume = await sesuaikanCairanObat({
        entri, sebelumnya: terakhir ?? null, isian: input, petugas: perawat, actor, aturan: aturanShift, kini: clock.now(),
        diberikanAt: entri.waktuPemberian ? parseClientDateTime(waktuNyata(toEntryDTO(entri), entri.waktuPemberian)) : null,
      }, tx);
      return { ...toEntryDTO(entri), batch, volume };
    });
  }

  async function addEntry(
    kunjunganId: string, input: MarEntryInput, actor: Actor, permintaanId?: string,
  ): Promise<MarEntryDTO> {
    return simpanKiriman(
      () => catat(kunjunganId, input, actor, permintaanId),
      async () => {
        const tersimpan = await kirimanMilik(permintaanId, actor, (id) => dal.findKiriman(id, kunjunganId));
        return tersimpan && toEntryDTO(tersimpan);
      },
    );
  }

  return { get, listTempat, listPetugas, konfirmasiPetugas, addEntry };
}

export const marService = makeMarService();
