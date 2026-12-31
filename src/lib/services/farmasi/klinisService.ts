import { profesiPenulis, wajibVerifikasi } from "@/lib/cppt/aturanCppt";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth/actor";
import * as alergiDal from "@/lib/dal/asesmenMedis/asesmenAlergiDal";
import * as cpptDal from "@/lib/dal/cppt/cpptDal";
import * as defaultDal from "@/lib/dal/farmasi/klinisDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatWaktu, halanganCatat, lanjutanJenis, type PalingAwal } from "@/lib/farmasi/klinis/aturan";
import { cpptEfekSamping, cpptHasil, cpptMasalah, type IsiCppt } from "@/lib/farmasi/klinis/cpptFarmasi";
import { sebutAsal } from "@/lib/farmasi/klinis/hasilTerakhir";
import { JENIS_CATATAN, LANJUTAN_UNTUK, type JenisCatatan } from "@/lib/farmasi/klinis/katalog";
import type {
  CatatanKlinisDTO, CatatanKlinisInput, FarmasiKlinisDTO, HapusKlinisInput, HasilPemantauanDTO, IsiCatatan, IsiLanjutan, LanjutanKlinisInput, ObatTerkait,
} from "@/lib/schemas/farmasi/klinis";
import { muatPencatat } from "@/lib/services/actorName";
import { listDokterKunjungan, pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { parseClientDateTime, rsJam, rsTanggal } from "@/lib/time/rsTime";
import { hasilPantauService } from "./hasilPantauService";
import { toCatatanDTO } from "./klinisDto";
import { riwayatEfekService } from "./riwayatEfekService";

type Kunjungan = NonNullable<kunjunganDal.KunjunganEntity>;
type ObatKunjungan = FarmasiKlinisDTO["obat"][number];

const json = (isi: object) => isi as Prisma.InputJsonObject;
const sebutWaktu = (waktu: Date | string): string => `${rsTanggal(new Date(waktu))} ${rsJam(new Date(waktu))}`;

interface Pilihan {
  dal?: typeof defaultDal;
  pantau?: typeof hasilPantauService;
  riwayat?: typeof riwayatEfekService;
  kini?: () => Date;
}

export function makeKlinisService({ dal = defaultDal, pantau = hasilPantauService, riwayat = riwayatEfekService, kini = () => new Date() }: Pilihan = {}) {
  async function konteks(resepId: string): Promise<Kunjungan> {
    const resep = await resepDal.findById(resepId);
    if (!resep || resep.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    const kunjungan = await kunjunganDal.findById(resep.kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  async function obatKunjungan(kunjunganId: string): Promise<ObatKunjungan[]> {
    const resep = await resepDal.listByKunjungan(kunjunganId);
    return resep.filter((r) => r.status !== "Dibatalkan").flatMap((r) => r.items).map((i) => ({ resepItemId: i.id, nama: i.namaObat }));
  }

  async function wajibCatatan(id: string, kunjunganId: string, tx?: Tx): Promise<defaultDal.CatatanEntity> {
    const catatan = await dal.cari(id, kunjunganId, tx);
    if (!catatan || catatan.deletedAt) throw Errors.notFound("Catatan tidak ditemukan. Muat ulang daftarnya");
    return catatan;
  }

  async function muat(resepId: string, actor: Actor): Promise<FarmasiKlinisDTO> {
    const kunjungan = await konteks(resepId);
    const [catatan, efekLama, obat, dokter] = await Promise.all([
      dal.listByKunjungan(kunjungan.id),
      riwayat.kunjunganLain(kunjungan.patientId, kunjungan.id),
      obatKunjungan(kunjungan.id),
      listDokterKunjungan(kunjungan.id),
    ]);
    return {
      kunjunganId: kunjungan.id,
      catatan: catatan.map((c) => toCatatanDTO(c, actor.userId)),
      efekLama,
      obat: [...new Map(obat.map((o) => [o.nama, o])).values()],
      dokter,
      halangan: Object.fromEntries(JENIS_CATATAN.map((j) => [j, halanganCatat(j, kunjungan)])) as Record<JenisCatatan, string | null>,
    };
  }

  function bacaWaktu(isian: string, sejak: PalingAwal | null): Date {
    const waktu = parseClientDateTime(isian);
    if (!waktu) throw Errors.validation("Waktunya tidak valid");
    const galat = galatWaktu(waktu, kini(), sejak);
    if (galat) throw Errors.validation(galat);
    return waktu;
  }

  async function tentukanObat(kunjunganId: string, dipilih: CatatanKlinisInput["obat"]): Promise<ObatTerkait[]> {
    const milik = dipilih.some((o) => "resepItemId" in o) ? await obatKunjungan(kunjunganId) : [];
    return dipilih.map((o) => {
      if ("nama" in o) return { resepItemId: null, nama: o.nama };
      const obat = milik.find((m) => m.resepItemId === o.resepItemId);
      if (!obat) throw Errors.validation("Ada obat yang tidak lagi ada di resep pasien ini. Muat ulang daftarnya");
      return obat;
    });
  }

  async function susunIsi(input: CatatanKlinisInput): Promise<IsiCatatan[JenisCatatan]> {
    switch (input.jenis) {
      case "Pemantauan":
        return { tujuan: input.tujuan, parameter: input.parameter.map((p, i) => ({ id: `p${i + 1}`, ...p })) };
      case "EfekSamping": {
        const { jenis: _jenis, obat: _obat, ...isi } = input;
        return { ...isi, waktu: bacaWaktu(isi.waktu, null).toISOString() };
      }
      case "Masalah": {
        const { nama } = await pastikanDokter(input.dokterId, "Dokter yang diberi tahu", "dokterId");
        const { kategori, uraian, rekomendasi, dokterId } = input;
        return { kategori, uraian, rekomendasi, dokterId, dokter: nama };
      }
    }
  }

  function susunCppt(jenis: JenisCatatan, isi: IsiCatatan[JenisCatatan], obat: ObatTerkait[]): IsiCppt | null {
    if (jenis === "Masalah") return cpptMasalah(isi as IsiCatatan["Masalah"], obat);
    if (jenis === "Pemantauan") return null;
    const efek = isi as IsiCatatan["EfekSamping"];
    return cpptEfekSamping(efek, obat, sebutWaktu(efek.waktu));
  }

  async function tulisCppt({ id, unit }: Kunjungan, isi: IsiCppt | null, pencatat: Awaited<ReturnType<typeof muatPencatat>>, actor: Actor, tx: Tx): Promise<string | null> {
    if (!isi) return null;
    const cppt = await cpptDal.create({
      ...isi,
      kunjunganId: id,
      profesi: profesiPenulis(pencatat.profesi, actor.roles),
      penulis: pencatat.nama,
      jenisCatatan: "SOAP",
      verified: wajibVerifikasi(unit, "SOAP") ? false : null,
      flagged: false,
      waktuCatatan: kini(),
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    }, tx);
    return cppt.id;
  }

  async function catatAlergi(kunjunganId: string, { alergi, gejala }: IsiCatatan["EfekSamping"], obat: ObatTerkait[], pemeriksa: string, actor: Actor, tx: Tx): Promise<string[]> {
    if (!alergi) return [];
    const penulis = { pemeriksa, authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId };
    const ids: string[] = [];
    for (const { nama } of obat) {
      const baris = await alergiDal.createItem({
        kunjunganId,
        category: "Obat",
        allergen: nama,
        reactions: gejala,
        severity: alergi,
        status: "Dicurigai",
        keterangan: "Dari laporan efek samping obat, dicatat Farmasi",
        ...penulis,
      }, tx);
      ids.push(baris.id);
    }
    if ((await alergiDal.getHeader(kunjunganId, tx))?.nka) await alergiDal.upsertHeader(kunjunganId, { nka: false, ...penulis }, tx);
    return ids;
  }

  async function simpan(kunjungan: Kunjungan, input: CatatanKlinisInput, actor: Actor, id: string | undefined): Promise<defaultDal.CatatanEntity> {
    const halangan = halanganCatat(input.jenis, kunjungan);
    if (halangan) throw Errors.conflict(halangan);
    const [obat, isi, pencatat] = await Promise.all([tentukanObat(kunjungan.id, input.obat), susunIsi(input), muatPencatat(actor)]);
    const cppt = halanganCatat("Masalah", kunjungan) ? null : susunCppt(input.jenis, isi, obat);
    return transaction(async (tx) => {
      const cpptId = await tulisCppt(kunjungan, cppt, pencatat, actor, tx);
      const alergiIds = input.jenis === "EfekSamping"
        ? await catatAlergi(kunjungan.id, isi as IsiCatatan["EfekSamping"], obat, pencatat.nama, actor, tx)
        : [];
      const baris = await dal.buat({
        id,
        kunjunganId: kunjungan.id,
        jenis: input.jenis,
        obat: obat.map(json),
        isi: json(isi),
        cpptId,
        alergiIds,
        oleh: pencatat.nama,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
      return wajibCatatan(baris.id, kunjungan.id, tx);
    });
  }

  async function buat(resepId: string, input: CatatanKlinisInput, actor: Actor, permintaanId?: string): Promise<CatatanKlinisDTO> {
    const kunjungan = await konteks(resepId);
    const catatan = await simpanKiriman(
      () => simpan(kunjungan, input, actor, permintaanId),
      async () => tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjungan.id)), "Catatan"),
    );
    return toCatatanDTO(catatan, actor.userId);
  }

  function palingAwal({ waktuKunjungan }: Kunjungan, catatan: defaultDal.CatatanEntity): PalingAwal {
    return catatan.jenis === "EfekSamping"
      ? { pada: new Date((catatan.isi as unknown as IsiCatatan["EfekSamping"]).waktu), sebutan: "efek samping ini muncul" }
      : { pada: waktuKunjungan, sebutan: "pasien datang" };
  }

  function periksaLanjutan(kunjungan: Kunjungan, catatan: defaultDal.CatatanEntity, input: LanjutanKlinisInput, actor: Actor): void {
    const jenis = catatan.jenis as JenisCatatan;
    if (!LANJUTAN_UNTUK[jenis].includes(input.jenis)) throw Errors.validation("Tindak lanjut ini tidak berlaku untuk catatan ini");
    const halangan = jenis === "Pemantauan" ? halanganCatat(jenis, kunjungan) : null;
    if (halangan) throw Errors.conflict(halangan);
    if (lanjutanJenis(toCatatanDTO(catatan, actor.userId), "Selesai").length > 0) throw Errors.conflict("Pemantauan ini sudah diakhiri. Muat ulang daftarnya");
    if (input.jenis !== "Hasil") return;
    const { parameter } = catatan.isi as unknown as IsiCatatan["Pemantauan"];
    const dikenal = new Set(parameter.map((p) => p.id));
    const ditulis = input.nilai.map((n) => n.parameter);
    if (ditulis.some((id) => !dikenal.has(id)) || new Set(ditulis).size < ditulis.length) throw Errors.validation("Ada nilai yang bukan parameter pemantauan ini");
  }

  const hasilUntuk = (kunjungan: Kunjungan, { isi }: defaultDal.CatatanEntity) => pantau.muat({ kunjunganIds: [kunjungan.id], patientId: kunjungan.patientId }, (isi as unknown as IsiCatatan["Pemantauan"]).parameter);

  async function hasilTerbaru(resepId: string, catatanId: string): Promise<HasilPemantauanDTO> {
    const kunjungan = await konteks(resepId);
    const catatan = await wajibCatatan(catatanId, kunjungan.id);
    if (catatan.jenis !== "Pemantauan") throw Errors.validation("Catatan ini bukan pemantauan terapi");
    return { kunjunganId: kunjungan.id, datang: kunjungan.waktuKunjungan.toISOString(), hasil: await hasilUntuk(kunjungan, catatan) };
  }

  async function denganAsal(kunjungan: Kunjungan, catatan: defaultDal.CatatanEntity, input: LanjutanKlinisInput, waktu: Date): Promise<IsiLanjutan> {
    if (input.jenis !== "Hasil" || catatan.jenis !== "Pemantauan") return input;
    return { ...input, nilai: sebutAsal(input.nilai, await hasilUntuk(kunjungan, catatan), waktu) };
  }

  async function simpanLanjutan(kunjungan: Kunjungan, catatanId: string, input: LanjutanKlinisInput, actor: Actor, id: string | undefined): Promise<void> {
    const awal = await wajibCatatan(catatanId, kunjungan.id);
    const waktu = bacaWaktu(input.waktu, palingAwal(kunjungan, awal));
    const [pencatat, isian] = await Promise.all([muatPencatat(actor), denganAsal(kunjungan, awal, input, waktu)]);
    await transaction(async (tx) => {
      await dal.kunci(catatanId, tx);
      const catatan = await wajibCatatan(catatanId, kunjungan.id, tx);
      periksaLanjutan(kunjungan, catatan, input, actor);
      const cppt = isian.jenis === "Hasil"
        ? cpptHasil(catatan.isi as unknown as IsiCatatan["Pemantauan"], catatan.obat as unknown as ObatTerkait[], isian, sebutWaktu)
        : null;
      const { jenis, waktu: _waktu, ...isi } = isian;
      await dal.buatLanjutan({
        id,
        catatanId,
        jenis,
        waktu,
        isi: json(isi),
        cpptId: await tulisCppt(kunjungan, cppt, pencatat, actor, tx),
        oleh: pencatat.nama,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
    });
  }

  async function lanjut(resepId: string, catatanId: string, input: LanjutanKlinisInput, actor: Actor, permintaanId?: string): Promise<CatatanKlinisDTO> {
    const kunjungan = await konteks(resepId);
    await wajibCatatan(catatanId, kunjungan.id);
    await simpanKiriman(
      async () => {
        await simpanLanjutan(kunjungan, catatanId, input, actor, permintaanId);
        return true;
      },
      async () => !!tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.cariLanjutan(id, catatanId)), "Tindak lanjut") || null,
    );
    return toCatatanDTO(await wajibCatatan(catatanId, kunjungan.id), actor.userId);
  }

  async function penghapusan({ alasan }: HapusKlinisInput, actor: Actor): Promise<defaultDal.Penghapusan> {
    return { deletedAt: kini(), deletedOleh: (await muatPencatat(actor)).nama, alasanHapus: alasan };
  }

  async function hapus(resepId: string, catatanId: string, input: HapusKlinisInput, actor: Actor): Promise<void> {
    const kunjungan = await konteks(resepId);
    const jejak = await penghapusan(input, actor);
    await transaction(async (tx) => {
      await dal.kunci(catatanId, tx);
      const catatan = await wajibCatatan(catatanId, kunjungan.id, tx);
      if (catatan.authorUserId !== actor.userId) throw Errors.forbidden("Catatan ini hanya bisa dihapus oleh penulisnya");
      const halangan = halanganCatat(catatan.jenis as JenisCatatan, kunjungan);
      if (halangan) throw Errors.conflict(halangan);
      if (catatan.lanjutan.length > 0) throw Errors.conflict("Catatan ini sudah punya tindak lanjut, jadi tidak bisa dihapus");
      await dal.hapus(catatanId, jejak, tx);
      await Promise.all(catatan.alergiIds.map((id) => alergiDal.softDeleteItem(id, tx)));
      if (catatan.cpptId && !halanganCatat("Masalah", kunjungan)) await cpptDal.softDelete(catatan.cpptId, tx);
    });
  }

  async function hapusLanjutan(resepId: string, catatanId: string, lanjutanId: string, input: HapusKlinisInput, actor: Actor): Promise<CatatanKlinisDTO> {
    const kunjungan = await konteks(resepId);
    const catatan = await wajibCatatan(catatanId, kunjungan.id);
    const halangan = catatan.jenis === "Pemantauan" ? halanganCatat("Pemantauan", kunjungan) : null;
    if (halangan) throw Errors.conflict(halangan);
    const lanjutan = catatan.lanjutan.find((l) => l.id === lanjutanId);
    if (!lanjutan) throw Errors.notFound("Tindak lanjut tidak ditemukan. Muat ulang daftarnya");
    if (lanjutan.authorUserId !== actor.userId) throw Errors.forbidden("Tindak lanjut ini hanya bisa dihapus oleh penulisnya");
    const jejak = await penghapusan(input, actor);
    await transaction(async (tx) => {
      if ((await dal.hapusLanjutan(lanjutanId, jejak, tx)) === 0) throw Errors.conflict("Tindak lanjut ini sudah dihapus");
      if (lanjutan.cpptId) await cpptDal.softDelete(lanjutan.cpptId, tx);
    });
    return toCatatanDTO(await wajibCatatan(catatanId, kunjungan.id), actor.userId);
  }

  return { muat, hasilTerbaru, buat, lanjut, hapus, hapusLanjutan };
}

export const klinisService = makeKlinisService();
