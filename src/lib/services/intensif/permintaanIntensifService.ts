import type { Actor } from "@/lib/auth/actor";
import { dalamCakupan, petugasIntensif } from "@/lib/auth/aksesArea";
import * as bedAllocationDal from "@/lib/dal/bedAllocationDal";
import * as diagnosaDal from "@/lib/dal/diagnosa/diagnosaDal";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as mutasiDal from "@/lib/dal/mutasiDal";
import * as ruanganDal from "@/lib/dal/ruanganDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { periksaJawaban, perluJawaban } from "@/lib/intensif/jawaban";
import { LABEL_KELAS, ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { JawabanIntensifDTO } from "@/lib/schemas/intensif/jawaban";
import type { BahanPenilaianDTO } from "@/lib/schemas/intensif/penilaian";
import type { BedPilihanDTO, JawabInput, PermintaanIntensifDTO, PermintaanStateDTO, TibaInput } from "@/lib/schemas/intensif/permintaan";
import type { LembarTransferData } from "@/lib/schemas/mutasi";
import { ringkasResusitasi } from "@/lib/services/batasTerapi/statusBerlaku";
import { bedAllocationService } from "@/lib/services/bedAllocationService";
import { listDokterKunjungan } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { pembatalanService } from "@/lib/services/kunjungan/pembatalanService";
import { kunjunganService } from "@/lib/services/kunjunganService";
import { mutasiService } from "@/lib/services/mutasiService";
import { hitungDinilai, makeMuatBahan, tandaiKriteria } from "./bahanKriteria";
import { makeDokterPemutus } from "./dokterPemutus";
import { jawabanUntuk, keJawabanDTO } from "./jawabanDto";
import { rangkaiRawat } from "./rawatIntensif";

type Kunjungan = NonNullable<Awaited<ReturnType<typeof penilaianDal.kunjungan>>>;
type Ruangan = NonNullable<Awaited<ReturnType<typeof ruanganDal.findLocation>>>;

interface Permintaan {
  kunjungan: Kunjungan;
  pindah: mutasiDal.MutasiEntity | null;
  ruangan: Ruangan;
  jenis: JenisIntensif;
}

const muatBahan = makeMuatBahan();
const pemutus = makeDokterPemutus();

const TIDAK_ADA = "Permintaan ini sudah tidak ada. Pasien sudah masuk, dipindahkan ke tempat lain, atau permintaannya dibatalkan.";

function pastikanPetugasIntensif(actor: Actor): void {
  if (petugasIntensif(actor)) return;
  throw Errors.forbidden("Hanya dokter dan perawat ruang intensif yang menjawab permintaan ini. Minta admin menugaskan Anda ke ruangannya di Mapping Hub, SDM Assignment.");
}

const menungguAdmisi = ({ unit, areaRawat, status }: Kunjungan): boolean =>
  unit === "RawatInap" && areaRawat === "Intensif" && status === "Registered";

async function cariPermintaan(kunjunganId: string, tx?: Tx): Promise<Permintaan> {
  const kunjungan = await penilaianDal.kunjungan(kunjunganId, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const pindah = kunjungan.status === "InService" ? await mutasiDal.findPendingByKunjungan(kunjunganId, tx) : null;
  const menunggu = pindah ? perluJawaban(pindah.dariKelas, pindah.keKelas) : menungguAdmisi(kunjungan);
  const ruanganId = pindah?.keRuanganId ?? kunjungan.ruanganId;
  const ruangan = menunggu && ruanganId ? await ruanganDal.findLocation(ruanganId, tx) : null;
  if (!ruangan || !ruangIntensif(ruangan.locationType)) throw Errors.forbiddenState(TIDAK_ADA);
  return { kunjungan, pindah, ruangan, jenis: ruangan.locationType };
}

const jawabanTerakhir = async ({ kunjungan: { id: kunjunganId }, pindah }: Permintaan, tx?: Tx) =>
  jawabanUntuk(await penilaianDal.listJawaban([kunjunganId], tx), { kunjunganId, mutasiId: pindah?.id ?? null });

async function pilihanBed({ kunjungan, ruangan }: Permintaan, tx?: Tx): Promise<BedPilihanDTO[]> {
  const alokasi = new Map((await bedAllocationDal.listActive(ruangan.beds.map((b) => b.id), tx)).map((a) => [a.bedId, a]));
  return ruangan.beds.map(({ id, kode, nama, status }): BedPilihanDTO => {
    const dipakai = alokasi.get(id);
    if (dipakai?.kunjunganId === kunjungan.id) return { id, kode, nama, state: dipakai.status === "Occupied" ? "current" : "target" };
    if (dipakai) return { id, kode, nama, state: dipakai.status === "Occupied" ? "occupied" : "reserved" };
    return { id, kode, nama, state: status === "active" ? "available" : "unavailable" };
  });
}

const bahanUntuk = async ({ kunjungan, jenis }: Permintaan, kini: Date) => {
  const { kunjunganIds } = rangkaiRawat(kunjungan, await rawatDal.listAsalIgd([kunjungan.id]));
  const [bahan, diagnosa] = await Promise.all([
    muatBahan(jenis, { kunjunganIds, patientId: kunjungan.patientId }, kini),
    diagnosaDal.listUtamaByKunjunganIds(kunjunganIds),
  ]);
  return { bahan, diagnosa: diagnosa[0] ? `${diagnosa[0].kodeIcd10} ${diagnosa[0].namaDiagnosis}` : null };
};

function kePermintaanDTO({ kunjungan, pindah, ruangan, jenis }: Permintaan, diagnosa: string | null, bed: BedPilihanDTO[]): PermintaanIntensifDTO {
  return {
    cara: pindah ? "pindah" : "admisi",
    mutasiId: pindah?.id ?? null,
    jenis,
    ruanganNama: ruangan.nama,
    asal: pindah ? pindah.dariRuanganNama : kunjungan.asalMasuk,
    diagnosa,
    alasan: pindah?.alasan ?? null,
    catatan: pindah?.catatan ?? null,
    dimintaOleh: pindah?.diajukanOleh ?? null,
    dimintaAt: (pindah?.diajukanAt ?? kunjungan.waktuKunjungan).toISOString(),
    lembarTransfer: (pindah?.lembarTransfer as unknown as LembarTransferData | null) ?? null,
    noSep: kunjungan.sep?.noSep ?? null,
    bedId: bed.find((b) => b.state === "target")?.id ?? null,
    bed,
  };
}

async function rekamPengirim({ kunjungan: { id, areaRawat }, pindah }: Permintaan): Promise<PermintaanStateDTO["rekamPengirim"]> {
  if (pindah) return { kunjunganId: id, area: areaRawat };
  const [asal] = await rawatDal.listAsalIgd([id]);
  return asal ? { kunjunganId: asal.igd.id, area: "IGD" } : null;
}

async function state(kunjunganId: string, actor: Actor, kini = new Date()): Promise<PermintaanStateDTO> {
  pastikanPetugasIntensif(actor);
  const permintaan = await cariPermintaan(kunjunganId);
  const [{ bahan, diagnosa }, bed, jawaban, dokterSendiri, resusitasi, pengirim] = await Promise.all([
    bahanUntuk(permintaan, kini), pilihanBed(permintaan), jawabanTerakhir(permintaan), pemutus.sendiri(actor), ringkasResusitasi(kunjunganId), rekamPengirim(permintaan),
  ]);
  return {
    permintaan: kePermintaanDTO(permintaan, diagnosa, bed),
    rekamPengirim: pengirim,
    resusitasi,
    bahan,
    dokterSendiri,
    jawaban: keJawabanDTO(jawaban),
    dokter: dokterSendiri ? [] : await listDokterKunjungan(kunjunganId),
  };
}

function nilai(input: JawabInput, bahan: BahanPenilaianDTO | null, jenis: JenisIntensif) {
  const dinilai = bahan && input.nilaiKriteria ? tandaiKriteria(bahan, "Masuk", jenis, input) : null;
  const salah = periksaJawaban(input, dinilai && hitungDinilai(dinilai));
  if (Object.keys(salah).length > 0) throw galatIsian(salah);
  const diterima = input.jawaban === "Terima";
  return {
    darurat: diterima && !dinilai && bahan?.kriteria.status === "Berlaku",
    memenuhi: diterima && dinilai ? true : null,
    prioritas: diterima && dinilai ? input.prioritas : null,
    alasan: input.alasan || null,
    ...(dinilai ?? { butir: [] }),
  };
}

async function siapkanBed(permintaan: Permintaan, bedId: string | null, darurat: boolean, tx: Tx): Promise<void> {
  const { kunjungan, pindah, ruangan } = permintaan;
  const pilihan = await pilihanBed(permintaan, tx);
  const dipesan = pilihan.find((b) => b.state === "target") ?? null;
  if (!bedId) {
    if (dipesan || darurat || !ruangan.beds.some((b) => b.status === "active")) return;
    throw galatIsian({ bedId: pilihan.some((b) => b.state === "available") ? "Pilih bed untuk pasien ini" : "Semua bed terisi. Kosongkan satu bed dulu, atau jawab Tunda." });
  }
  if (bedId === dipesan?.id) return;
  const bed = pilihan.find((b) => b.id === bedId);
  if (bed?.state !== "available") throw galatIsian({ bedId: "Bed ini baru saja dipakai. Pilih bed lain." });
  if (dipesan) await bedAllocationService.releaseReserved(kunjungan.id, tx);
  await bedAllocationService.reserve(bed.id, kunjungan.id, tx);
  if (!pindah) return void await kunjunganDal.gantiBed(kunjungan.id, bed.id, tx);
  if ((await mutasiDal.gantiBed(pindah.id, pindah.version, { keBedId: bed.id, keBedKode: bed.kode }, tx)) === 0) throw Errors.conflict(TIDAK_ADA);
}

async function tolak({ kunjungan, pindah, jenis }: Permintaan, alasan: string, penilai: string, kini: Date, tx: Tx): Promise<void> {
  const keterangan = `Ditolak ${LABEL_KELAS[jenis]}: ${alasan}`;
  if (pindah) {
    await bedAllocationService.releaseReserved(kunjungan.id, tx);
    if ((await mutasiDal.markBatal(pindah.id, pindah.version, penilai, keterangan, kini, tx)) === 0) throw Errors.conflict(TIDAK_ADA);
    return;
  }
  const lengkap = await kunjunganDal.findById(kunjungan.id, tx);
  if (!lengkap) throw Errors.notFound("Kunjungan tidak ditemukan");
  await pembatalanService.gugurkan(lengkap, keterangan, tx);
}

async function jawab(
  kunjunganId: string, input: JawabInput, actor: Actor, permintaanId?: string, kini = new Date(),
): Promise<JawabanIntensifDTO | null> {
  pastikanPetugasIntensif(actor);
  const baris = await simpanKiriman(async () => {
    const awal = await cariPermintaan(kunjunganId);
    const { bahan } = await bahanUntuk(awal, kini);
    const dinilai = nilai(input, bahan, awal.jenis);
    const pencatat = await pemutus.catat(actor, input.dokterPegawaiId, kini);
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const permintaan = await cariPermintaan(kunjunganId, tx);
      const { jenis, ruangan, pindah } = permintaan;
      if ((pindah?.id ?? null) !== input.mutasiId || jenis !== awal.jenis) throw Errors.conflict(TIDAK_ADA);
      const sebelumnya = await jawabanTerakhir(permintaan, tx);
      if ((sebelumnya?.id ?? null) !== input.jawabanSebelumnya) {
        throw Errors.conflict(`Permintaan ini baru saja dijawab ${sebelumnya?.penilai ?? "petugas lain"}. Periksa jawabannya, lalu simpan lagi bila tetap ingin mengubahnya.`);
      }
      if (input.jawaban === "Terima") await siapkanBed(permintaan, input.bedId, dinilai.darurat, tx);
      const tersimpan = await penilaianDal.buat({
        id: permintaanId,
        kunjunganId,
        arah: "Masuk",
        jawaban: input.jawaban,
        mutasiId: input.mutasiId,
        jenisRuangan: jenis,
        ruanganId: ruangan.id,
        ruanganNama: ruangan.nama,
        ...dinilai,
        ...pencatat,
        createdAt: kini,
      }, tx);
      if (input.jawaban === "Tolak") await tolak(permintaan, input.alasan, pencatat.penilai, kini, tx);
      return tersimpan;
    });
  }, () => kirimanMilik(permintaanId, actor, (id) => penilaianDal.cari(id, [kunjunganId])));
  return keJawabanDTO(baris);
}

async function tiba(kunjunganId: string, { mutasiId }: TibaInput, actor: Actor): Promise<{ kunjunganId: string }> {
  const kunjungan = await penilaianDal.kunjungan(kunjunganId);
  if (!kunjungan || !(petugasIntensif(actor) || dalamCakupan(actor, kunjungan))) throw Errors.notFound("Kunjungan tidak ditemukan");
  if (mutasiId) {
    const pindah = await mutasiDal.findById(mutasiId);
    if (!pindah || !ruangIntensif(pindah.keKelas)) throw Errors.notFound("Permintaan pindah tidak ditemukan");
    await mutasiService.selesai(kunjunganId, mutasiId, actor);
    return { kunjunganId };
  }
  if (menungguAdmisi(kunjungan)) await kunjunganService.transition(kunjunganId, "receive", kunjungan.version, actor);
  else throw Errors.forbiddenState(TIDAK_ADA);
  return { kunjunganId };
}

export const permintaanIntensifService = { state, jawab, tiba };
