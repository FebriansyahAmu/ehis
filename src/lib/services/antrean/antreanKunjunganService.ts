import { bisaLangkah, SEBELUM_POLI, type AksiAntrean } from "@/lib/antrean/aturan/alur";
import { keadaanResep, type KeadaanResep } from "@/lib/antrean/aturan/farmasi";
import { estimasiDilayani, slotTerdekat } from "@/lib/antrean/aturan/jadwal";
import { wajibDilaporkan } from "@/lib/antrean/aturan/kirim";
import { hariIni, jamKini, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultAntreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity, PatchAntrean } from "@/lib/dal/antrean/antreanDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import type { PoliEntity } from "@/lib/dal/antrean/pengaturanDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { CaraBayar, JenisPasien, StatusAntrean, TaskId } from "@/lib/schemas/antrean/nilai";
import type { KunjunganActionName, RegisterKunjunganInput } from "@/lib/schemas/kunjungan";
import { rsDayKey } from "@/lib/time/rsTime";
import { cariLoket as cariLoketBawaan } from "./loketTujuan";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { antreanAktifLain, pastikanUntukPasien } from "./pasienAntrean";
import { pelakuDari } from "./pelaku";
import { slotTanggal } from "./slotHariIni";

type DataPenjamin = Pick<RegisterKunjunganInput, "penjaminTipe" | "rujukan" | "sep">;
type DataPendaftaran = DataPenjamin &
  Pick<RegisterKunjunganInput, "kodebooking" | "patientId" | "poli" | "ruanganId" | "dpjpId">;

const AKSI_KUNJUNGAN: Partial<Record<KunjunganActionName, AksiAntrean>> = {
  call: "panggilPoli",
  recall: "panggilPoli",
  receive: "layaniPoli",
  reopen: "bukaLagi",
  cancel: "batal",
};

const AKSI_RESEP: Partial<Record<KeadaanResep, AksiAntrean>> = {
  disiapkan: "layaniFarmasi",
  selesai: "selesaiFarmasi",
  tanpa: "tutupFarmasi",
};

const AWAL_HARI = "00:00";
const JENIS_KUNJUNGAN = { rujukanFktp: 1, kontrol: 3, rujukanAntarRs: 4 } as const;

interface TujuanPoli {
  poli: PoliEntity;
  dokterId: string | null;
}

type PatchPenjamin = Pick<PatchAntrean, "caraBayar" | "jenisKunjungan" | "nomorReferensi">;
type PatchFarmasi = Pick<PatchAntrean, "farmasiAwalan" | "farmasiAngka" | "farmasiLoketId">;

const TASK_OBAT_DISIAPKAN: TaskId = 6;
const TANPA_NOMOR_FARMASI: PatchFarmasi = { farmasiAwalan: null, farmasiAngka: null, farmasiLoketId: null };

interface Deps {
  clock?: Clock;
  mesin?: MesinAntrean;
  antreanDal?: typeof defaultAntreanDal;
  cariLoket?: typeof cariLoketBawaan;
}

const caraBayarDari = (penjaminTipe: string): CaraBayar => (penjaminTipe.startsWith("BPJS_") ? "BPJS" : "Umum");

function dasarPenjamin({ penjaminTipe, rujukan, sep }: DataPenjamin, a: AntreanEntity): PatchPenjamin {
  const caraBayar = caraBayarDari(penjaminTipe);
  if (caraBayar === "Umum") return { caraBayar, jenisKunjungan: null, nomorReferensi: null };
  if (sep?.skdpNoSurat) {
    return { caraBayar, jenisKunjungan: JENIS_KUNJUNGAN.kontrol, nomorReferensi: sep.skdpNoSurat };
  }
  const kontrolBersurat = a.jenisKunjungan === JENIS_KUNJUNGAN.kontrol && a.nomorReferensi;
  if (!rujukan || kontrolBersurat) return { caraBayar };
  const antarRs = rujukan.asalRujukan === "Faskes2";
  return {
    caraBayar,
    jenisKunjungan: antarRs ? JENIS_KUNJUNGAN.rujukanAntarRs : JENIS_KUNJUNGAN.rujukanFktp,
    nomorReferensi: rujukan.noRujukan,
  };
}

const dokterTujuan = (a: AntreanEntity | null, poli: PoliEntity, { dpjpId }: DataPendaftaran): string | null =>
  dpjpId ?? (a?.poliId === poli.id ? a.dokterId : null);

const sedangMengambilObat = (a: AntreanEntity): boolean =>
  a.status === "DipanggilFarmasi" && a.tasks.some((t) => t.taskid === TASK_OBAT_DISIAPKAN);

function pastikanUntukPoli(a: AntreanEntity, poli: PoliEntity): void {
  if (!a.poli || a.poli.id === poli.id) return;
  throw Errors.conflict(
    `Pasien masih memegang nomor ${nomorBerlaku(a)} untuk ${a.poli.location.nama}. Daftarkan dari nomor itu, atau batalkan nomornya dahulu`,
  );
}

function pastikanBerdokter(dokterId: string | null, poli: PoliEntity, { penjaminTipe }: DataPendaftaran): void {
  if (dokterId || !wajibDilaporkan({ poli, caraBayar: caraBayarDari(penjaminTipe) })) return;
  throw Errors.validation("Pilih DPJP dahulu. Antrean poli ini dilaporkan ke BPJS beserta dokternya");
}

export function makeAntreanKunjunganService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const antreanDal = deps.antreanDal ?? defaultAntreanDal;
  const cariLoket = deps.cariLoket ?? cariLoketBawaan;

  const poliTujuan = ({ ruanganId, poli }: DataPendaftaran, tx: Tx): Promise<PoliEntity | null> =>
    pengaturanDal.findPoliByLokasi({ locationId: ruanganId, nama: poli }, tx);

  async function pastikanBisaDitautkan(a: AntreanEntity, pasienId: string, waktu: Date, tx: Tx): Promise<void> {
    if (a.kunjungan) throw Errors.conflict("Antrean ini sudah dipakai untuk kunjungan lain");
    if (kunciTanggal(a.tanggal) !== rsDayKey(waktu)) {
      throw Errors.validation("Tanggal kunjungan berbeda dengan tanggal antrean");
    }
    await pastikanUntukPasien(antreanDal, a, pasienId, tx);
  }

  async function jadwalUntuk(
    a: AntreanEntity,
    { poli, dokterId }: TujuanPoli,
    tx: Tx,
  ): Promise<Pick<PatchAntrean, "slotId" | "estimasiAt">> {
    if (!dokterId) return { slotId: null, estimasiAt: null };
    if (a.slotId && a.poliId === poli.id && a.dokterId === dokterId) return {};
    const kini = clock.now();
    const tanggal = kunciTanggal(a.tanggal);
    const slots = await slotTanggal(tanggal, { locationIds: [poli.locationId], dokterId }, tx);
    const dipilih = slotTerdekat(slots, tanggal === hariIni(kini) ? jamKini(kini) : AWAL_HARI);
    if (!dipilih) return { slotId: null, estimasiAt: null };
    const { slot, terpakai } = dipilih;
    return { slotId: slot.id, estimasiAt: estimasiDilayani(tanggal, slot, terpakai.jkn + terpakai.nonJkn, kini) };
  }

  async function angkaPoli(a: AntreanEntity, kode: string, tx: Tx): Promise<number> {
    return a.awalan === kode ? a.angka : antreanDal.nomorBerikut(a.tanggal, kode, tx);
  }

  async function masukPoli(
    a: AntreanEntity,
    tujuan: TujuanPoli,
    data: DataPendaftaran,
    actor: Actor,
    tx: Tx,
  ): Promise<string> {
    const { poli, dokterId } = tujuan;
    await mesin.langkahWajib(a, "daftarPoli", await pelakuDari(actor), tx, {
      patch: {
        pasienId: data.patientId,
        poliId: poli.id,
        poliAwalan: poli.kode,
        poliAngka: await angkaPoli(a, poli.kode, tx),
        dokterId,
        ...(await jadwalUntuk(a, tujuan, tx)),
        ...dasarPenjamin(data, a),
      },
    });
    return a.kodebooking;
  }

  async function pakaiNomor(kodebooking: string, data: DataPendaftaran, waktu: Date, actor: Actor, tx: Tx) {
    const antrean = await antreanDal.kunciByKodebooking(kodebooking, tx);
    if (!antrean) throw Errors.validation("Kode booking antrean tidak ditemukan");
    await pastikanBisaDitautkan(antrean, data.patientId, waktu, tx);

    const poli = await poliTujuan(data, tx);
    if (!poli) throw Errors.validation("Poliklinik tujuan belum diatur di Pengaturan antrean");
    const dokterId = dokterTujuan(antrean, poli, data);
    if (!dokterId) throw Errors.validation("Pilih DPJP dahulu. Dokter wajib diisi untuk pasien yang memakai nomor antrean");
    return masukPoli(antrean, { poli, dokterId }, data, actor, tx);
  }

  async function terbitkanNomor(poli: PoliEntity, tanggal: string, data: DataPendaftaran, actor: Actor, tx: Tx) {
    const pelaku = await pelakuDari(actor);
    const angka = await antreanDal.nomorBerikut(tanggalDb(tanggal), poli.kode, tx);
    return mesin.ambilNomor(
      {
        tanggal,
        sumber: "Onsite",
        jenisPasien: (await kunjunganDal.pernahBerkunjung(data.patientId, tx)) ? "Lama" : "Baru",
        caraBayar: caraBayarDari(data.penjaminTipe),
        pasienId: data.patientId,
        poliId: poli.id,
        awalan: poli.kode,
        angka,
      },
      pelaku,
      tx,
    );
  }

  async function daftarkan(
    data: DataPendaftaran,
    waktu: Date,
    actor: Actor,
    tx: Tx,
  ): Promise<string | undefined> {
    if (data.kodebooking) return pakaiNomor(data.kodebooking, data, waktu, actor, tx);

    const tanggal = hariIni(clock.now());
    if (rsDayKey(waktu) !== tanggal) return undefined;
    const poli = await poliTujuan(data, tx);
    if (!poli?.aktif) return undefined;

    const aktif = await antreanDal.findAktifPasien(data.patientId, tanggalDb(tanggal), tx);
    if (aktif && (aktif.kunjungan || !SEBELUM_POLI.includes(aktif.status as StatusAntrean))) return undefined;
    if (aktif) pastikanUntukPoli(aktif, poli);
    const dokterId = dokterTujuan(aktif, poli, data);
    pastikanBerdokter(dokterId, poli, data);
    const antrean = aktif ?? (await terbitkanNomor(poli, tanggal, data, actor, tx));
    return masukPoli(antrean, { poli, dokterId }, data, actor, tx);
  }

  async function ikutiPenjamin(kunjunganId: string, data: DataPenjamin, actor: Actor, tx: Tx): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    const patch = dasarPenjamin(data, antrean);
    await mesin.perbarui(antrean, "ubahPenjamin", patch, await pelakuDari(actor), tx, {
      data: { lama: antrean.caraBayar, baru: data.penjaminTipe },
    });
  }

  const loketFarmasiMasihAda = async ({ farmasiLoketId }: AntreanEntity, tx: Tx): Promise<boolean> =>
    farmasiLoketId !== null && (await pengaturanDal.findLoket(farmasiLoketId, tx)) !== null;

  async function nomorDiFarmasi(a: AntreanEntity, tx: Tx): Promise<PatchFarmasi> {
    const kini = clock.now();
    const tanggal = kunciTanggal(a.tanggal);
    if (tanggal !== hariIni(kini) || (await loketFarmasiMasihAda(a, tx))) return {};
    const loket = await cariLoket(
      {
        layanan: "Farmasi",
        jenisPasien: a.jenisPasien as JenisPasien,
        kelompok: a.prioritas ? "Prioritas" : (a.caraBayar as CaraBayar),
        poliId: null,
        tanggal,
        kini,
      },
      tx,
    );
    if (!loket) return TANPA_NOMOR_FARMASI;
    const farmasiAngka = await antreanDal.nomorBerikut(a.tanggal, loket.huruf, tx);
    return { farmasiAwalan: loket.huruf, farmasiAngka, farmasiLoketId: loket.id };
  }

  async function selesaiDiPoli(a: AntreanEntity, kunjunganId: string, actor: Actor, tx: Tx): Promise<void> {
    if (!bisaLangkah(a.status as StatusAntrean, "keFarmasi")) return;
    const resep = keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx));
    const pelaku = await pelakuDari(actor);
    if (resep === "tanpa" || resep === "selesai") {
      await mesin.langkah(a, "selesaiPoli", pelaku, tx);
      return;
    }
    const diFarmasi = await mesin.langkah(a, "keFarmasi", pelaku, tx, { patch: await nomorDiFarmasi(a, tx) });
    if (diFarmasi && resep === "disiapkan") await mesin.langkah(diFarmasi, "layaniFarmasi", pelaku, tx);
  }

  async function bisaDibukaLagi(a: AntreanEntity, tx: Tx): Promise<boolean> {
    if (kunciTanggal(a.tanggal) !== hariIni(clock.now())) return false;
    return !a.pasien || (await antreanAktifLain(antreanDal, a, a.pasien.id, tx)) === null;
  }

  async function ikutiKunjungan(
    kunjunganId: string,
    aksi: KunjunganActionName,
    actor: Actor,
    tx: Tx,
    alasan = "Kunjungan dibatalkan",
  ): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    if (aksi === "complete") return selesaiDiPoli(antrean, kunjunganId, actor, tx);
    if (aksi === "reopen" && !(await bisaDibukaLagi(antrean, tx))) return;
    const aksiAntrean = AKSI_KUNJUNGAN[aksi];
    if (!aksiAntrean) return;
    const opsi = aksiAntrean === "batal" ? { keterangan: alasan, patch: { alasanBatal: alasan } } : {};
    await mesin.langkah(antrean, aksiAntrean, await pelakuDari(actor), tx, opsi);
  }

  async function ikutiResep(kunjunganId: string, actor: Actor, tx: Tx): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    const resep = keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx));
    if (resep === "disiapkan" && sedangMengambilObat(antrean)) return;
    const aksi = AKSI_RESEP[resep];
    if (aksi) await mesin.langkah(antrean, aksi, await pelakuDari(actor), tx);
  }

  return { daftarkan, ikutiPenjamin, ikutiKunjungan, ikutiResep };
}

export const antreanKunjunganService = makeAntreanKunjunganService();
