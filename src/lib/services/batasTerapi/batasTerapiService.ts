import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth/actor";
import { membatasiTerapi, periksaKeputusan } from "@/lib/batas-terapi/aturan";
import { keadaanResusitasi, type Aksi } from "@/lib/batas-terapi/berlaku";
import { diputuskanPasien } from "@/lib/batas-terapi/dasar";
import { isiDisaksikan } from "@/lib/batas-terapi/isiDisaksikan";
import type { IzinUbah } from "@/lib/batas-terapi/izin";
import { tanpaResusitasi, type StatusResusitasi } from "@/lib/batas-terapi/status";
import * as dal from "@/lib/dal/batasTerapi/batasTerapiDal";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as petugasDal from "@/lib/dal/petugasKedua/petugasKeduaDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { tolakKembar } from "@/lib/errors/unik";
import { PROFESI_SAKSI } from "@/lib/petugas/petugasKedua";
import type {
  BatasTerapiDTO, CabutInput, DokterTercatat, KonfirmasiSaksiInput, PutuskanBatasInput, RingkasResusitasiDTO, TetapkanInput, TinjauInput,
} from "@/lib/schemas/batasTerapi/batasTerapi";
import type { BuktiPetugasDTO, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { resolveActorNama } from "@/lib/services/actorName";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { makeDokterPemutus } from "@/lib/services/intensif/dokterPemutus";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { kebijakanBatasTerapiService } from "@/lib/services/master/kebijakanBatasTerapiService";
import {
  listPetugasKedua, petugasKeduaService, petugasKeduaWajib, SAKSI_KEPUTUSAN,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsDayKey } from "@/lib/time/rsTime";
import { keKeputusanDTO } from "./keputusanDto";
import { keRingkas, muatPerawatan, ringkasResusitasi } from "./statusBerlaku";

type Isi = Omit<Prisma.BatasTerapiUncheckedCreateInput, "id" | "kunjunganId" | "aksi" | "menggantikanId" | "petugas" | "ruanganNama" | "createdAt">;
type SusunIsi = (berlaku: dal.BarisBatasTerapi | null) => Isi;

const pemutus = makeDokterPemutus();

const BERUBAH = "Keputusannya baru saja diubah petugas lain. Muat ulang, lalu periksa lagi.";

const tujuanSaksi = (kunjunganId: string, keputusan: TetapkanInput): string =>
  `resusitasi:${kunjunganId}:${createHash("sha256").update(isiDisaksikan(keputusan)).digest("hex")}`;

const petugasKlinis = async ({ pegawaiId }: Actor): Promise<boolean> =>
  pegawaiId !== null && (await petugasDal.findAktif(pegawaiId, PROFESI_SAKSI)) !== null;

async function dokterPenulis(actor: Actor): Promise<DokterTercatat> {
  const dokter = await pemutus.sendiri(actor);
  if (!dokter) throw Errors.forbidden("Status resusitasi hanya bisa ditetapkan dokter dari akunnya sendiri");
  return dokter;
}

const atauNull = (isi: string): string | null => isi || null;

const pilihanDokter = (ids: readonly string[], sebagai: string, medan: string): Promise<DokterTercatat[]> =>
  Promise.all([...new Set(ids)].map((id) => pastikanDokter(id, sebagai, medan)));

const keJson = (dokter: readonly DokterTercatat[]) => dokter as unknown as Prisma.InputJsonValue;

async function siapkanTetapkan(kunjunganId: string, input: TetapkanInput, actor: Actor, kini: Date): Promise<SusunIsi> {
  const dokter = await dokterPenulis(actor);
  const kebijakan = await kebijakanBatasTerapiService.muat();
  const salah = periksaKeputusan(input, { hariIni: rsDayKey(kini), kebijakanAda: kebijakan !== null, pemutusId: dokter.pegawaiId });
  if (Object.keys(salah).length > 0) throw galatIsian(salah);

  const { status, dasar, terapi } = input;
  const penetap = { status, dokter: dokter.nama, dokterPegawaiId: dokter.pegawaiId, catatan: atauNull(input.catatan) };
  if (!tanpaResusitasi(status)) {
    return (berlaku) => {
      if (berlaku && tanpaResusitasi(berlaku.status as StatusResusitasi)) throw Errors.conflict(BERUBAH);
      return { ...penetap, alasan: atauNull(input.alasan) };
    };
  }

  const [tim, konsultan, saksi] = await Promise.all([
    pilihanDokter(input.tim.filter((id) => id !== dokter.pegawaiId), "Dokter yang ikut memutuskan", "tim"),
    pilihanDokter(input.konsultan, "Dokter tim konsultasi", "konsultan"),
    input.buktiSaksi ? petugasKeduaService.terima(input.buktiSaksi, SAKSI_KEPUTUSAN, tujuanSaksi(kunjunganId, input), actor) : null,
  ]);
  if (!saksi) throw petugasKeduaWajib(SAKSI_KEPUTUSAN, "keputusan ini");
  const wali = diputuskanPasien(dasar)
    ? {}
    : { waliNama: input.waliNama, waliHubungan: input.waliHubungan, waliKontak: atauNull(input.waliKontak) };
  return () => ({
    ...penetap,
    ...wali,
    dasar,
    alasan: input.alasan,
    informasi: input.informasi,
    perawatan: atauNull(input.perawatan),
    terapi,
    tim: keJson(tim),
    konsultan: keJson(konsultan),
    konsultasiPada: input.konsultasiPada && new Date(input.konsultasiPada),
    nomorSk: membatasiTerapi(terapi) ? kebijakan?.nomorSk : null,
    saksi: saksi.nama,
    saksiPegawaiId: saksi.pegawaiId,
    saksiBukti: saksi.bukti,
  });
}

function pastikanDibatasi(berlaku: dal.BarisBatasTerapi | null): dal.BarisBatasTerapi {
  if (berlaku && tanpaResusitasi(berlaku.status as StatusResusitasi)) return berlaku;
  throw Errors.conflict(BERUBAH);
}

async function siapkanTinjau({ catatan }: TinjauInput, actor: Actor): Promise<SusunIsi> {
  const dokter = await dokterPenulis(actor);
  return (baris) => {
    const berlaku = pastikanDibatasi(baris);
    return {
      status: berlaku.status,
      dasar: berlaku.dasar,
      alasan: berlaku.alasan,
      waliNama: berlaku.waliNama,
      waliHubungan: berlaku.waliHubungan,
      waliKontak: berlaku.waliKontak,
      informasi: berlaku.informasi,
      perawatan: berlaku.perawatan,
      terapi: berlaku.terapi as Prisma.InputJsonValue,
      tim: berlaku.tim as Prisma.InputJsonValue,
      konsultan: berlaku.konsultan as Prisma.InputJsonValue,
      konsultasiPada: berlaku.konsultasiPada,
      nomorSk: berlaku.nomorSk,
      saksi: berlaku.saksi,
      saksiPegawaiId: berlaku.saksiPegawaiId,
      catatan: atauNull(catatan),
      dokter: dokter.nama,
      dokterPegawaiId: dokter.pegawaiId,
    };
  };
}

async function siapkanCabut({ alasan }: CabutInput, actor: Actor): Promise<SusunIsi> {
  if (!await petugasKlinis(actor)) throw Errors.forbidden("Hanya dokter dan perawat yang bisa mengembalikan pasien ke resusitasi penuh");
  return (berlaku) => {
    pastikanDibatasi(berlaku);
    return { status: "Penuh", alasan };
  };
}

function siapkan(kunjunganId: string, input: PutuskanBatasInput, actor: Actor, kini: Date): Promise<SusunIsi> {
  if (input.aksi === "Tetapkan") return siapkanTetapkan(kunjunganId, input, actor, kini);
  return input.aksi === "Tinjau" ? siapkanTinjau(input, actor) : siapkanCabut(input, actor);
}

function pastikanBoleh(izin: IzinUbah, aksi: Aksi): void {
  if (izin === "Semua" || (izin === "Cabut" && aksi === "Cabut")) return;
  throw Errors.forbiddenState(izin === "Cabut"
    ? "Kunjungan IGD-nya sudah selesai. Sampai pasien diterima di bangsal, statusnya hanya bisa dikembalikan ke resusitasi penuh."
    : "Status resusitasi hanya bisa diubah selama pasien dirawat");
}

async function catat(kunjunganId: string, input: PutuskanBatasInput, actor: Actor, permintaanId: string | undefined, kini: Date) {
  const [susun, petugas] = await Promise.all([siapkan(kunjunganId, input, actor, kini), resolveActorNama(actor)]);
  return transaction(async (tx) => {
    await kunjunganDal.kunci(kunjunganId, tx);
    const { dibuka, izin, perawatan } = await muatPerawatan(kunjunganId, tx);
    pastikanBoleh(izin, input.aksi);
    const { berlaku } = keadaanResusitasi(await dal.daftar(perawatan.patientId, tx), perawatan);
    if ((berlaku?.id ?? null) !== input.menggantikan) throw Errors.conflict(BERUBAH);
    const ruangan = dibuka.ruanganId ? await penilaianDal.ruangan(dibuka.ruanganId, tx) : null;
    return tolakKembar(dal.buat({
      ...susun(berlaku),
      id: permintaanId,
      kunjunganId,
      aksi: input.aksi satisfies Aksi,
      menggantikanId: berlaku?.id ?? null,
      ruanganNama: ruangan?.nama ?? null,
      petugas,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      createdAt: kini,
    }, tx), "Konfirmasi saksinya sudah dipakai. Minta saksi mengonfirmasi sekali lagi.");
  });
}

async function state(kunjunganId: string, actor: Actor): Promise<BatasTerapiDTO> {
  const { izin, perawatan } = await muatPerawatan(kunjunganId);
  const [baris, kebijakan, dokterSendiri, bisaMencabut] = await Promise.all([
    dal.daftar(perawatan.patientId), kebijakanBatasTerapiService.muat(), pemutus.sendiri(actor), petugasKlinis(actor),
  ]);
  const keadaan = keadaanResusitasi(baris, perawatan);
  const riwayat = baris.map((b) => keKeputusanDTO(b, perawatan.kunjunganIds));
  const cari = (dicari: dal.BarisBatasTerapi | null) => riwayat.find(({ id }) => id === dicari?.id) ?? null;
  return {
    ringkas: keRingkas(keadaan, perawatan),
    berlaku: cari(keadaan.berlaku),
    sebelumnya: cari(keadaan.sebelumnya),
    riwayat,
    kebijakan,
    izin,
    dokterSendiri,
    bisaMencabut,
  };
}

async function putuskan(
  kunjunganId: string, input: PutuskanBatasInput, actor: Actor, permintaanId?: string, kini = new Date(),
): Promise<BatasTerapiDTO> {
  await simpanKiriman(
    () => catat(kunjunganId, input, actor, permintaanId, kini),
    () => kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjunganId)),
  );
  return state(kunjunganId, actor);
}

const ringkas = (kunjunganId: string): Promise<RingkasResusitasiDTO> => ringkasResusitasi(kunjunganId);

async function listSaksi(kunjunganId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
  const { dibuka } = await muatPerawatan(kunjunganId);
  return listPetugasKedua(SAKSI_KEPUTUSAN, actor, { id: dibuka.ruanganId });
}

async function konfirmasiSaksi(kunjunganId: string, { keputusan, ...input }: KonfirmasiSaksiInput, actor: Actor): Promise<BuktiPetugasDTO> {
  await dokterPenulis(actor);
  await muatPerawatan(kunjunganId);
  return petugasKeduaService.konfirmasi(input, SAKSI_KEPUTUSAN, tujuanSaksi(kunjunganId, keputusan), actor);
}

export const batasTerapiService = { state, ringkas, putuskan, listSaksi, konfirmasiSaksi };
