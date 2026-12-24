import type { TujuanLoket } from "@/lib/antrean/aturan/loket";
import { hariIni, jamKini, kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as identitasDal from "@/lib/dal/antrean/identitasDal";
import type { PasienAnjungan } from "@/lib/dal/antrean/identitasDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors, isAppError } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import type { CaraBayar, JenisPasien } from "@/lib/schemas/antrean/nilai";
import { akhirHari } from "@/lib/services/kunjungan/jadwalKunjungan";
import { kunjunganService } from "@/lib/services/kunjunganService";
import { cariLoket } from "./loketTujuan";
import { mesinAntrean, type MesinAntrean, type OpsiLangkah } from "./mesinAntrean";
import { pelakuDari, type Pelaku } from "./pelaku";

const PENJAMIN_LEWAT_LOKET = ["Asuransi", "Jamkesda"];
const MASIH_BERNOMOR = "Anda masih punya nomor lain di loket admisi. Pakai nomor itu, atau ubah di loket admisi";

export interface OpsiLoket {
  loketId?: string;
  keterangan?: string;
}

export interface DepsCheckin {
  clock?: Clock;
  mesin?: MesinAntrean;
  daftarkan?: typeof kunjunganService.registerKunjungan;
}

export const penjaminUtama = (p: PasienAnjungan) => p.penjamin.find((j) => j.isPrimer) ?? p.penjamin[0];

export const bisaLangsungKePoli = (caraBayar: string, p: PasienAnjungan): boolean =>
  caraBayar === "Umum" && p.dataLengkap && !PENJAMIN_LEWAT_LOKET.includes(penjaminUtama(p)?.tipe ?? "");

type KunjunganAntrean = NonNullable<AntreanEntity["kunjungan"]>;

const sepTerbit = ({ sep }: KunjunganAntrean): boolean =>
  sep !== null && sep.status === "Terbit" && sep.noSep !== null && sep.deletedAt === null;

const urusanAdmisiSelesai = (a: AntreanEntity, kunjungan: KunjunganAntrean): boolean =>
  a.caraBayar !== "BPJS" || sepTerbit(kunjungan);

export function makeCheckinService(deps: DepsCheckin = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const daftarkan = deps.daftarkan ?? kunjunganService.registerKunjungan;

  function pastikanHarinya(a: AntreanEntity): void {
    const tanggal = kunciTanggal(a.tanggal);
    if (tanggal === hariIni(clock.now())) return;
    throw Errors.forbiddenState(`Booking ini untuk ${teksTanggal(tanggal)}. Check-in hanya bisa pada hari pemeriksaan`);
  }

  async function loketUntuk(jenisPasien: JenisPasien, tujuan: TujuanLoket, tanggal: string, tx: Tx) {
    const dipilih = await cariLoket({ ...tujuan, jenisPasien, tanggal, kini: clock.now() }, tx);
    if (!dipilih) throw Errors.forbiddenState("Belum ada loket admisi yang menerima nomor. Hubungi petugas");
    return dipilih;
  }

  const hadirDiLoket = (a: AntreanEntity, pelaku: Pelaku, tx: Tx, opsi: OpsiLangkah): Promise<AntreanEntity> =>
    tolakKembar(mesin.langkahWajib(a, "hadirAdmisi", pelaku, tx, opsi), MASIH_BERNOMOR);

  async function arahkanKeLoket(a: AntreanEntity, pelaku: Pelaku, tx: Tx, opsi: OpsiLoket = {}): Promise<AntreanEntity> {
    const kelompok = a.prioritas ? "Prioritas" : (a.caraBayar as CaraBayar);
    const tujuan = { kelompok, poliId: a.poliId } as const;
    const loketId =
      opsi.loketId ?? (await loketUntuk(a.jenisPasien as JenisPasien, tujuan, kunciTanggal(a.tanggal), tx)).id;
    return hadirDiLoket(a, pelaku, tx, { loketId, keterangan: opsi.keterangan, patch: { loketId } });
  }

  async function keLoket(a: AntreanEntity, actor: Actor, opsi?: OpsiLoket): Promise<AntreanEntity> {
    const pelaku = await pelakuDari(actor);
    return transaction((tx) => arahkanKeLoket(a, pelaku, tx, opsi));
  }

  async function daftarkanKePoli(
    a: AntreanEntity,
    pasienId: string,
    actor: Actor,
    opsi?: OpsiLoket,
  ): Promise<AntreanEntity> {
    if (!a.poli || !a.dokter) return keLoket(a, actor, opsi);
    try {
      await daftarkan(
        {
          patientId: pasienId,
          unit: "RawatJalan",
          tanggal: kunciTanggal(a.tanggal),
          jam: jamKini(clock.now()),
          poli: a.poli.location.nama,
          ruanganId: a.poli.location.id,
          dpjpId: a.dokter.id,
          penjaminTipe: "Umum",
          kodebooking: a.kodebooking,
        },
        actor,
      );
    } catch (e) {
      if (isAppError(e)) return keLoket(a, actor, { ...opsi, keterangan: e.message });
      throw e;
    }
    return (await antreanDal.findById(a.id)) ?? a;
  }

  async function pastikanTanpaKunjunganLain({ pasien }: AntreanEntity, tx: Tx): Promise<void> {
    if (!pasien) return;
    await antreanDal.kunciPasien(pasien.id, tx);
    const lain = await kunjunganDal.findActiveByPatient(pasien.id, { sampai: akhirHari(clock.now()) }, tx);
    if (!lain) return;
    throw Errors.forbiddenState("Pasien masih punya kunjungan lain yang belum selesai. Hubungi petugas loket admisi");
  }

  async function lanjutkanKunjungan(
    a: AntreanEntity,
    kunjungan: KunjunganAntrean,
    actor: Actor,
    opsi?: OpsiLoket,
  ): Promise<AntreanEntity> {
    const pelaku = await pelakuDari(actor);
    return transaction(async (tx) => {
      await pastikanTanpaKunjunganLain(a, tx);
      await kunjunganDal.catatHadir(kunjungan.id, clock.now(), tx);
      if (!urusanAdmisiSelesai(a, kunjungan)) return arahkanKeLoket(a, pelaku, tx, opsi);
      return mesin.langkahWajib(a, "daftarPoli", pelaku, tx, { loketId: opsi?.loketId });
    });
  }

  async function checkin(a: AntreanEntity, actor: Actor, opsi?: OpsiLoket): Promise<AntreanEntity> {
    pastikanHarinya(a);
    if (a.kunjungan) return lanjutkanKunjungan(a, a.kunjungan, actor, opsi);
    const pasien = a.pasien ? await identitasDal.findPasienById(a.pasien.id) : null;
    const langsung = pasien !== null && bisaLangsungKePoli(a.caraBayar, pasien);
    return langsung ? daftarkanKePoli(a, pasien.id, actor, opsi) : keLoket(a, actor, opsi);
  }

  return { pastikanHarinya, loketUntuk, hadirDiLoket, arahkanKeLoket, daftarkanKePoli, checkin };
}

export const checkinService = makeCheckinService();
