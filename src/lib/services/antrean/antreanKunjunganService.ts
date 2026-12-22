import type { AksiAntrean } from "@/lib/antrean/aturan/alur";
import { keadaanResep, type KeadaanResep } from "@/lib/antrean/aturan/farmasi";
import { estimasiDilayani, slotTerdekat } from "@/lib/antrean/aturan/jadwal";
import { hariIni, jamKini, kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultAntreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity, PatchAntrean } from "@/lib/dal/antrean/antreanDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { KunjunganActionName, RegisterKunjunganInput } from "@/lib/schemas/kunjungan";
import { rsDayKey } from "@/lib/time/rsTime";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari } from "./pelaku";
import { slotTanggal } from "./slotHariIni";

type DataPenjamin = Pick<RegisterKunjunganInput, "penjaminTipe" | "rujukan" | "sep">;
type DataPendaftaran = DataPenjamin & Pick<RegisterKunjunganInput, "patientId" | "poli" | "ruanganId" | "dpjpId">;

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
  poliId: string;
  locationId: string;
  dokterId: string;
}

type PatchPenjamin = Pick<PatchAntrean, "caraBayar" | "jenisKunjungan" | "nomorReferensi">;

function dasarPenjamin({ penjaminTipe, rujukan, sep }: DataPenjamin, a: AntreanEntity): PatchPenjamin {
  if (!penjaminTipe.startsWith("BPJS_")) return { caraBayar: "Umum", jenisKunjungan: null, nomorReferensi: null };
  const caraBayar = "BPJS";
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

export function makeAntreanKunjunganService(
  deps: { clock?: Clock; mesin?: MesinAntrean; antreanDal?: typeof defaultAntreanDal } = {},
) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const antreanDal = deps.antreanDal ?? defaultAntreanDal;

  async function antreanAktifLain(a: AntreanEntity, pasienId: string, tx: Tx): Promise<AntreanEntity | null> {
    const aktif = await antreanDal.findAktifPasien(pasienId, a.tanggal, tx);
    return aktif?.id === a.id ? null : aktif;
  }

  async function pastikanBisaDitautkan(a: AntreanEntity, pasienId: string, waktu: Date, tx: Tx): Promise<void> {
    if (a.kunjungan) throw Errors.conflict("Antrean ini sudah dipakai untuk kunjungan lain");
    if (a.pasien && a.pasien.id !== pasienId) throw Errors.conflict("Antrean ini milik pasien lain");
    if (kunciTanggal(a.tanggal) !== rsDayKey(waktu)) {
      throw Errors.validation("Tanggal kunjungan berbeda dengan tanggal antrean");
    }
    const lain = await antreanAktifLain(a, pasienId, tx);
    if (lain) throw Errors.conflict(`Pasien masih punya antrean ${formatNomor(lain.awalan, lain.angka)} hari ini`);
  }

  async function tentukanTujuan(a: AntreanEntity, data: DataPendaftaran, tx: Tx): Promise<TujuanPoli> {
    const poli = await pengaturanDal.findPoliByLokasi({ locationId: data.ruanganId, nama: data.poli }, tx);
    if (!poli) throw Errors.validation("Poliklinik tujuan belum diatur di Pengaturan antrean");
    const dokterId = data.dpjpId ?? (a.poliId === poli.id ? a.dokterId : null);
    if (!dokterId) throw Errors.validation("Pilih DPJP dahulu. Dokter wajib diisi untuk pasien yang memakai nomor antrean");
    return { poliId: poli.id, locationId: poli.locationId, dokterId };
  }

  async function jadwalUntuk(
    a: AntreanEntity,
    { poliId, locationId, dokterId }: TujuanPoli,
    tx: Tx,
  ): Promise<Pick<PatchAntrean, "slotId" | "estimasiAt">> {
    if (a.slotId && a.poliId === poliId && a.dokterId === dokterId) return {};
    const kini = clock.now();
    const tanggal = kunciTanggal(a.tanggal);
    const slots = await slotTanggal(tanggal, { locationIds: [locationId], dokterId }, tx);
    const dipilih = slotTerdekat(slots, tanggal === hariIni(kini) ? jamKini(kini) : AWAL_HARI);
    if (!dipilih) return { slotId: null, estimasiAt: null };
    const { slot, terpakai } = dipilih;
    return { slotId: slot.id, estimasiAt: estimasiDilayani(tanggal, slot, terpakai.jkn + terpakai.nonJkn, kini) };
  }

  async function tautkan(
    kodebooking: string,
    data: DataPendaftaran,
    waktu: Date,
    actor: Actor,
    tx: Tx,
  ): Promise<void> {
    const antrean = await antreanDal.kunciByKodebooking(kodebooking, tx);
    if (!antrean) throw Errors.validation("Kode booking antrean tidak ditemukan");
    await pastikanBisaDitautkan(antrean, data.patientId, waktu, tx);

    const tujuan = await tentukanTujuan(antrean, data, tx);
    await mesin.langkahWajib(antrean, "daftarPoli", await pelakuDari(actor), tx, {
      patch: {
        pasienId: data.patientId,
        poliId: tujuan.poliId,
        dokterId: tujuan.dokterId,
        ...(await jadwalUntuk(antrean, tujuan, tx)),
        ...dasarPenjamin(data, antrean),
      },
    });
  }

  async function ikutiPenjamin(kunjunganId: string, data: DataPenjamin, actor: Actor, tx: Tx): Promise<void> {
    const antrean = await antreanDal.kunciByKunjungan(kunjunganId, tx);
    if (!antrean) return;
    const patch = dasarPenjamin(data, antrean);
    await mesin.perbarui(antrean, "ubahPenjamin", patch, await pelakuDari(actor), tx, {
      data: { lama: antrean.caraBayar, baru: data.penjaminTipe },
    });
  }

  async function selesaiDiPoli(a: AntreanEntity, kunjunganId: string, actor: Actor, tx: Tx): Promise<void> {
    const resep = keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx));
    const pelaku = await pelakuDari(actor);
    if (resep === "tanpa" || resep === "selesai") {
      await mesin.langkah(a, "selesaiPoli", pelaku, tx);
      return;
    }
    const diFarmasi = await mesin.langkah(a, "keFarmasi", pelaku, tx);
    if (diFarmasi && resep === "disiapkan") await mesin.langkah(diFarmasi, "layaniFarmasi", pelaku, tx);
  }

  async function bisaDibukaLagi(a: AntreanEntity, tx: Tx): Promise<boolean> {
    if (kunciTanggal(a.tanggal) !== hariIni(clock.now())) return false;
    return !a.pasien || (await antreanAktifLain(a, a.pasien.id, tx)) === null;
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
    const aksi = AKSI_RESEP[keadaanResep(await resepDal.listStatusByKunjungan(kunjunganId, tx))];
    if (aksi) await mesin.langkah(antrean, aksi, await pelakuDari(actor), tx);
  }

  return { tautkan, ikutiPenjamin, ikutiKunjungan, ikutiResep };
}

export const antreanKunjunganService = makeAntreanKunjunganService();
