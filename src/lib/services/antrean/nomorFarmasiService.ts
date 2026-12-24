import {
  depoSeurutan,
  halanganNomorFarmasi,
  keadaanResep,
  type HalanganNomor,
  type KeadaanResep,
} from "@/lib/antrean/aturan/farmasi";
import { hariIni, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import { AWALAN_FARMASI } from "@/lib/antrean/loketAntrean";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hashPii } from "@/lib/crypto/pii";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity, PasienDicari } from "@/lib/dal/antrean/antreanDal";
import { listPosFarmasi } from "@/lib/dal/antrean/pengaturanDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { KodebookingInput } from "@/lib/schemas/antrean/anjungan";
import type {
  CariPasienFarmasiInput,
  KunjunganFarmasiDTO,
  TiketFarmasiDTO,
} from "@/lib/schemas/antrean/anjunganFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { toAntreanDTO } from "./antreanMapper";
import { batasiAkunFarmasi, batasiIdentitasFarmasi, batasiNama } from "./batasAnjungan";
import { penandaDari, sidikIdentitas } from "./identitas";
import { masukFarmasi } from "./masukFarmasi";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari } from "./pelaku";

const KUNJUNGAN_MAKS = 5;

const PESAN: Record<Exclude<HalanganNomor, "hariLain">, string> = {
  gugur: "Nomor antrean kunjungan ini sudah dibatalkan. Tanyakan ke loket farmasi",
  belumDiperiksa: "Selesaikan pemeriksaan di poli dahulu, lalu ambil nomor farmasi",
  belumAdaResep: "Belum ada resep dari poli untuk kunjungan ini. Tanyakan ke perawat poli",
  sudahDiserahkan: "Obat untuk kunjungan ini sudah diserahkan",
  sudahDitutup: "Antrean kunjungan ini sudah selesai. Tunjukkan kode booking Anda ke loket farmasi",
};

const TIDAK_COCOK = {
  nama: "Nama dan tanggal lahir tidak cocok dengan kunjungan poli hari ini",
  nomor: "Nomor dan tanggal lahir tidak cocok dengan kunjungan poli hari ini",
};

interface Terbitan {
  antrean: AntreanEntity;
  sudahAda: boolean;
}

const kataDari = (nama: string): string[] => nama.toLowerCase().split(/\s+/).filter(Boolean);

const pesanHalangan = (halangan: HalanganNomor, a: AntreanEntity): string =>
  halangan === "hariLain"
    ? `Kode booking ini untuk ${teksTanggal(kunciTanggal(a.tanggal))}. Nomor farmasi hanya untuk kunjungan hari ini`
    : PESAN[halangan];

const toKunjunganDTO = (a: AntreanEntity): KunjunganFarmasiDTO => ({
  kodebooking: a.kodebooking,
  nama: a.pasien ? namaTersamar(a.pasien.nama) : null,
  poli: a.poli?.location.nama ?? null,
  dokter: a.dokter ? namaTampilPegawai(a.dokter.pegawai) : null,
});

export function makeNomorFarmasiService(deps: { clock?: Clock; mesin?: MesinAntrean } = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;

  async function resepDari({ kunjungan }: AntreanEntity, tx?: Tx): Promise<KeadaanResep> {
    return keadaanResep(kunjungan ? await resepDal.listStatusByKunjungan(kunjungan.id, tx) : []);
  }

  const halangan = (a: AntreanEntity, resep: KeadaanResep): HalanganNomor | null =>
    halanganNomorFarmasi({
      status: a.status as StatusAntrean,
      untukHariIni: kunciTanggal(a.tanggal) === hariIni(clock.now()),
      resep,
    });

  async function terbitkan({ kodebooking }: KodebookingInput, actor: Actor): Promise<Terbitan> {
    const pelaku = await pelakuDari(actor);
    return transaction(async (tx) => {
      const antrean = await antreanDal.kunciByKodebooking(kodebooking, tx);
      if (!antrean) throw Errors.notFound("Kode booking tidak ditemukan");
      const resep = await resepDari(antrean, tx);
      const alasan = halangan(antrean, resep);
      if (alasan) throw Errors.forbiddenState(pesanHalangan(alasan, antrean));

      const diFarmasi =
        antrean.status === "DilayaniPoli" ? await masukFarmasi(mesin, antrean, resep, pelaku, tx) : antrean;
      if (diFarmasi.farmasiAngka !== null) return { antrean: diFarmasi, sudahAda: true };
      const farmasiAngka = await antreanDal.nomorBerikut(antrean.tanggal, AWALAN_FARMASI, tx);
      await mesin.perbarui(diFarmasi, "ambilNomorFarmasi", { farmasiAngka }, pelaku, tx);
      const bernomor = await antreanDal.findById(antrean.id, tx);
      if (!bernomor) throw Errors.internal("Gagal memuat antrean sesudah diberi nomor farmasi");
      return { antrean: bernomor, sudahAda: false };
    });
  }

  async function hitungDiDepan(a: AntreanEntity): Promise<number> {
    const { farmasiAngka, kunjungan } = a;
    if (farmasiAngka === null || !kunjungan) return 0;
    const [resep, pos] = await Promise.all([resepDal.listBerjalan(kunjungan.id), listPosFarmasi()]);
    return antreanDal.hitungDiDepanFarmasi({ ...a, farmasiAngka }, depoSeurutan(resep, pos));
  }

  async function toTiket({ antrean: a, sudahAda }: Terbitan): Promise<TiketFarmasiDTO> {
    return {
      ...toKunjunganDTO(a),
      nomor: nomorBerlaku(a),
      tanggal: kunciTanggal(a.tanggal),
      status: a.status as StatusAntrean,
      diDepan: await hitungDiDepan(a),
      sudahAda,
    };
  }

  async function ambil(input: KodebookingInput, actor: Actor): Promise<TiketFarmasiDTO> {
    await batasiAkunFarmasi(actor);
    return toTiket(await terbitkan(input, actor));
  }

  async function beri(input: KodebookingInput, actor: Actor): Promise<AntreanDTO> {
    return toAntreanDTO((await terbitkan(input, actor)).antrean);
  }

  async function pasienDicari(input: CariPasienFarmasiInput): Promise<PasienDicari> {
    if (input.jenis !== "nama") {
      await batasiIdentitasFarmasi(sidikIdentitas(input));
      return penandaDari(input);
    }
    const kataNama = kataDari(input.nama);
    await batasiNama(hashPii(kataNama.join(" ")));
    return { kataNama };
  }

  async function cari(input: CariPasienFarmasiInput, actor: Actor): Promise<KunjunganFarmasiDTO[]> {
    await batasiAkunFarmasi(actor);
    const antrean = await antreanDal.cariPasienPoli({
      tanggal: tanggalDb(hariIni(clock.now())),
      pasien: await pasienDicari(input),
      tanggalLahir: tanggalDb(input.tanggalLahir),
      limit: KUNJUNGAN_MAKS,
    });
    const [pertama] = antrean;
    if (!pertama) throw Errors.notFound(TIDAK_COCOK[input.jenis === "nama" ? "nama" : "nomor"]);
    const alasan = await Promise.all(antrean.map(async (a) => halangan(a, await resepDari(a))));
    const bisa = antrean.filter((_, i) => alasan[i] === null);
    if (alasan[0] && bisa.length === 0) throw Errors.forbiddenState(pesanHalangan(alasan[0], pertama));
    return bisa.map(toKunjunganDTO);
  }

  return { cari, ambil, beri };
}

export const nomorFarmasiService = makeNomorFarmasiService();
