import { bisaLangkah, SEBELUM_POLI, type AksiAntrean } from "@/lib/antrean/aturan/alur";
import { depoLain, keadaanResep, resepBerjalan, type KeadaanResep } from "@/lib/antrean/aturan/farmasi";
import { namaHari } from "@/lib/antrean/aturan/hari";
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
import { listHariPraktik } from "@/lib/dal/master/jadwalDokterDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import {
  STATUS_DI_FARMASI,
  STATUS_DI_LOKET,
  type CaraBayar,
  type StatusAntrean,
  type TaskId,
} from "@/lib/schemas/antrean/nilai";
import type { KunjunganActionName, RegisterKunjunganInput } from "@/lib/schemas/kunjungan";
import { rsDayKey } from "@/lib/time/rsTime";
import { masukFarmasi } from "./masukFarmasi";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { listBelumDidaftarkan, pastikanUntukPasien } from "./pasienAntrean";
import { pelakuDari, type Pelaku } from "./pelaku";
import { poliUntukLokasi } from "./poliAntrean";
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

const AKSI_RESEP: Record<KeadaanResep, AksiAntrean> = {
  menunggu: "tungguTelaah",
  disiapkan: "layaniFarmasi",
  selesai: "selesaiFarmasi",
  tanpa: "tutupFarmasi",
};

const AWAL_HARI = "00:00";
const JENIS_KUNJUNGAN = { rujukanFktp: 1, kontrol: 3, rujukanAntarRs: 4 } as const;

interface OpsiKunjungan {
  alasan?: string;
  waktu?: Date;
}

interface TujuanPoli {
  poli: PoliEntity;
  dokterId: string | null;
}

type PatchPenjamin = Pick<PatchAntrean, "caraBayar" | "jenisKunjungan" | "nomorReferensi">;

const TASK_OBAT_DISIAPKAN: TaskId = 6;

interface Deps {
  clock?: Clock;
  mesin?: MesinAntrean;
  antreanDal?: typeof defaultAntreanDal;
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

async function tetapDiLoket(a: AntreanEntity, resep: KeadaanResep, kunjunganId: string, tx: Tx): Promise<boolean> {
  if (a.status !== "DipanggilFarmasi") return false;
  const pernahDisiapkan = a.tasks.some((t) => t.taskid === TASK_OBAT_DISIAPKAN);
  if (resep === "menunggu") return !pernahDisiapkan;
  if (resep !== "disiapkan" || !pernahDisiapkan) return false;
  const posId = a.riwayat[0]?.loket?.posId;
  if (!posId) return true;
  const dilayani = await pengaturanDal.listKodeDepoPos(posId, tx);
  return depoLain(await resepDal.listBerjalan(kunjunganId, tx), dilayani) === null;
}

const diFarmasi = (a: AntreanEntity): boolean => STATUS_DI_FARMASI.includes(a.status as StatusAntrean);
const diLoket = (a: AntreanEntity): boolean => STATUS_DI_LOKET.includes(a.status as StatusAntrean);
const belumDiPoli = (a: AntreanEntity): boolean => SEBELUM_POLI.includes(a.status as StatusAntrean);
const bernomorFarmasi = (a: AntreanEntity): boolean => a.farmasiAngka !== null;

function nomorUntukPoli(dipegang: readonly AntreanEntity[], poli: PoliEntity): AntreanEntity | null {
  const cocok = dipegang.find((a) => a.poliId === poli.id) ?? dipegang.find((a) => a.poliId === null) ?? null;
  const lain = dipegang.find((a) => a !== cocok && a.status !== "Booked");
  if (!lain) return cocok;
  const tujuan = lain.poli ? ` untuk ${lain.poli.location.nama}` : "";
  throw Errors.conflict(
    `Pasien masih memegang nomor ${nomorBerlaku(lain)}${tujuan}. Daftarkan dari nomor itu, atau batalkan nomornya dahulu`,
  );
}

function pastikanBerdokter(dokterId: string | null, poli: PoliEntity, { penjaminTipe }: DataPendaftaran): void {
  if (dokterId || !poli.aktif || !wajibDilaporkan({ poli, caraBayar: caraBayarDari(penjaminTipe) })) return;
  throw Errors.validation("Pilih DPJP dahulu. Antrean poli ini dilaporkan ke BPJS beserta dokternya");
}

async function pastikanTanpaJadwal({ locationId, location }: PoliEntity, dokterId: string, tx: Tx): Promise<void> {
  const hari = await listHariPraktik(dokterId, locationId, tx);
  if (hari.length === 0) return;
  const praktik = hari.map(namaHari).join(", ");
  throw Errors.validation(`Dokter ini praktik di ${location.nama} hari ${praktik}. Pilih tanggal atau dokter lain`);
}

export function makeAntreanKunjunganService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const antreanDal = deps.antreanDal ?? defaultAntreanDal;

  const poliTujuan = ({ ruanganId, poli }: DataPendaftaran, tx: Tx): Promise<PoliEntity | null> =>
    poliUntukLokasi({ locationId: ruanganId, nama: poli }, tx);

  function pastikanBisaDitautkan(a: AntreanEntity, waktu: Date): void {
    if (a.kunjungan) throw Errors.conflict("Antrean ini sudah dipakai untuk kunjungan lain");
    if (kunciTanggal(a.tanggal) !== rsDayKey(waktu)) {
      throw Errors.validation("Tanggal kunjungan berbeda dengan tanggal antrean");
    }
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
    if (!dipilih) {
      if (tanggal > hariIni(kini)) await pastikanTanpaJadwal(poli, dokterId, tx);
      return { slotId: null, estimasiAt: null };
    }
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
    const pelaku = await pelakuDari(actor);
    const patch: PatchAntrean = {
      pasienId: data.patientId,
      poliId: poli.id,
      poliAwalan: poli.kode,
      poliAngka: await angkaPoli(a, poli.kode, tx),
      dokterId,
      ...(await jadwalUntuk(a, tujuan, tx)),
      ...dasarPenjamin(data, a),
    };
    if (kunciTanggal(a.tanggal) > hariIni(clock.now())) await mesin.perbarui(a, "jadwalkan", patch, pelaku, tx);
    else await mesin.langkahWajib(a, "daftarPoli", pelaku, tx, { patch });
    return a.kodebooking;
  }

  async function pakaiNomor(kodebooking: string, data: DataPendaftaran, waktu: Date, actor: Actor, tx: Tx) {
    const antrean = await antreanDal.kunciByKodebooking(kodebooking, tx);
    if (!antrean) throw Errors.validation("Kode booking antrean tidak ditemukan");
    pastikanBisaDitautkan(antrean, waktu);

    const poli = await poliTujuan(data, tx);
    if (!poli) throw Errors.validation("Poliklinik tujuan tidak ditemukan di data ruangan");
    await pastikanUntukPasien(antreanDal, antrean, { pasienId: data.patientId, poliId: poli.id }, tx);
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
        sumber: "Loket",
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

    const tanggal = rsDayKey(waktu);
    if (tanggal < hariIni(clock.now())) return undefined;
    const poli = await poliTujuan(data, tx);
    if (!poli) return undefined;

    await antreanDal.kunciPasien(data.patientId, tx);
    const dipegang = await listBelumDidaftarkan(antreanDal, data.patientId, tanggalDb(tanggal), tx);
    const nomor = nomorUntukPoli(dipegang, poli);
    const dokterId = dokterTujuan(nomor, poli, data);
    pastikanBerdokter(dokterId, poli, data);
    const antrean = nomor ?? (await terbitkanNomor(poli, tanggal, data, actor, tx));
    return masukPoli(antrean, { poli, dokterId }, data, actor, tx);
  }

  async function ikutiPenjamin(kunjunganId: string, data: DataPenjamin, actor: Actor, tx: Tx): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    const patch = dasarPenjamin(data, antrean);
    const pelaku = await pelakuDari(actor);
    const catatan = { data: { lama: antrean.caraBayar, baru: data.penjaminTipe } };
    if (diLoket(antrean)) await mesin.langkahWajib(antrean, "daftarPoli", pelaku, tx, { patch, ...catatan });
    else await mesin.perbarui(antrean, "ubahPenjamin", patch, pelaku, tx, catatan);
  }

  async function selesaiDiPoli(
    a: AntreanEntity,
    kunjunganId: string,
    waktu: Date | undefined,
    actor: Actor,
    tx: Tx,
  ): Promise<void> {
    if (!bisaLangkah(a.status as StatusAntrean, "keFarmasi")) return;
    const resep = keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx));
    const pelaku = await pelakuDari(actor);
    if (resepBerjalan(resep)) await masukFarmasi(mesin, a, resep, pelaku, tx, waktu);
    else await mesin.langkah(a, "selesaiPoli", pelaku, tx, { waktu });
  }

  const bisaDibukaLagi = (a: AntreanEntity): boolean =>
    !(diFarmasi(a) && bernomorFarmasi(a)) && kunciTanggal(a.tanggal) === hariIni(clock.now());

  async function ikutiKunjungan(
    kunjunganId: string,
    aksi: KunjunganActionName,
    actor: Actor,
    tx: Tx,
    { alasan = "Kunjungan dibatalkan", waktu }: OpsiKunjungan = {},
  ): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    if (aksi !== "cancel" && belumDiPoli(antrean)) {
      throw Errors.forbiddenState("Pasien belum check-in. Minta pasien check-in di anjungan atau loket admisi dahulu");
    }
    if (aksi === "complete") return selesaiDiPoli(antrean, kunjunganId, waktu, actor, tx);
    if (aksi === "reopen" && !bisaDibukaLagi(antrean)) return;
    const aksiAntrean = AKSI_KUNJUNGAN[aksi];
    if (!aksiAntrean) return;
    const opsi = aksiAntrean === "batal" ? { keterangan: alasan, patch: { alasanBatal: alasan } } : {};
    await mesin.langkah(antrean, aksiAntrean, await pelakuDari(actor), tx, opsi);
  }

  async function kembaliKeFarmasi(a: AntreanEntity, resep: KeadaanResep, pelaku: Pelaku, tx: Tx): Promise<void> {
    if (a.status === "DilayaniPoli") {
      await masukFarmasi(mesin, a, resep, pelaku, tx);
    } else if (a.status === "Selesai" && bisaDibukaLagi(a)) {
      await masukFarmasi(mesin, await mesin.langkahWajib(a, "bukaLagi", pelaku, tx), resep, pelaku, tx);
    }
  }

  async function ikutiResep(kunjunganId: string, actor: Actor, tx: Tx): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    const resep = keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx));
    if (!diFarmasi(antrean)) {
      if (!bernomorFarmasi(antrean) || !resepBerjalan(resep)) return;
      return kembaliKeFarmasi(antrean, resep, await pelakuDari(actor), tx);
    }
    if (await tetapDiLoket(antrean, resep, kunjunganId, tx)) return;
    await mesin.langkah(antrean, AKSI_RESEP[resep], await pelakuDari(actor), tx);
  }

  return { daftarkan, ikutiPenjamin, ikutiKunjungan, ikutiResep };
}

export const antreanKunjunganService = makeAntreanKunjunganService();
