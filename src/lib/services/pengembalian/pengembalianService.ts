import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { tandaiBerubah } from "@/lib/dal/billing/invoiceDal";
import { findLocationNames } from "@/lib/dal/inventory/stockDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as defaultDal from "@/lib/dal/pengembalian/pengembalianDal";
import { petaTroli } from "@/lib/dal/resep/troliDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { tujuanKembali } from "@/lib/petugas/tujuanBukti";
import type {
  HasilPeriksaDTO, ObatBisaKembaliDTO, PengembalianDTO, PengembalianInput, PengembalianKunjunganDTO, PengembalianMasukDTO, PeriksaPengembalianInput,
} from "@/lib/schemas/pengembalian/pengembalian";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { resolveActorNama } from "@/lib/services/actorName";
import { koreksiPengembalian, type ObatDikreditkan } from "@/lib/services/billing/koreksiTagihanService";
import { masukkanObat } from "@/lib/services/inventory/masukObatService";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import {
  listPetugasKedua, PENDAMPING_NARKOTIKA, petugasKeduaService, petugasKeduaWajib,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { muatBatchPasien } from "@/lib/services/resep/batchPasien";
import { rsDayKey } from "@/lib/time/rsTime";

const TIDAK_ADA = "Pengembalian obat tidak ditemukan";
const SUDAH_DIPERIKSA = "Pengembalian ini sudah diperiksa Farmasi, jadi tidak bisa diubah lagi";

const toDTO = (e: defaultDal.PengembalianEntity): PengembalianDTO => ({
  id: e.id,
  menunggu: e.status === "Draft",
  catatan: e.catatan,
  penyerah: e.perawatPenyerah,
  penerima: e.apotekerPenerima || null,
  saksi: e.saksi,
  diperiksa: e.verifiedAt?.toISOString() ?? null,
  items: e.items.map((i) => ({
    id: i.id,
    resepItemId: i.resepItemId,
    namaObat: i.namaObat,
    satuan: i.satuan,
    isHAM: i.isHAM,
    isNarPsi: i.isNarPsi,
    jumlah: i.jumlahKembalikan,
    kondisi: i.kondisi,
    alasan: i.alasan,
    diterima: i.jumlahDiterima === null ? null : {
      jumlah: i.jumlahDiterima,
      kondisi: i.kondisiDiterima ?? i.kondisi,
      dikreditkan: i.dikreditkan,
    },
  })),
  createdAt: e.createdAt.toISOString(),
});

export function makePengembalianService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function pastikanKunjungan(kunjunganId: string): Promise<void> {
    if (!(await kunjunganDal.findById(kunjunganId))) throw Errors.notFound("Kunjungan tidak ditemukan");
  }

  async function muat(id: string, kunjunganId?: string, tx?: Tx): Promise<defaultDal.PengembalianEntity> {
    const dokumen = await dal.findById(id, tx);
    if (!dokumen || (kunjunganId && dokumen.kunjunganId !== kunjunganId)) throw Errors.notFound(TIDAK_ADA);
    return dokumen;
  }

  async function muatObat(kunjunganId: string, tx?: Tx): Promise<ObatBisaKembaliDTO[]> {
    const obat = await dal.listObatDiserahkan(kunjunganId, tx);
    const ids = obat.map((o) => o.id);
    const [acuan, troli] = await Promise.all([acuanObatService.peta(obat.map((o) => o.kodeObat), tx), petaTroli(ids, tx)]);
    return obat.map((o) => {
      const { dipakai = 0, kembali: sudahKembali = 0 } = troli.get(o.id) ?? {};
      const jumlahDiserahkan = Math.max(o.jumlah - dipakai, 0);
      return {
        resepItemId: o.id,
        namaObat: o.namaObat,
        satuan: acuan.get(o.kodeObat)?.satuan?.toLowerCase() ?? "unit",
        isHAM: o.isHAM,
        isNarPsi: narkotikaPsikotropika(o.kategori),
        diserahkan: (o.order.dispensings[0]?.createdAt ?? o.order.updatedAt).toISOString(),
        jumlahDiserahkan,
        sudahKembali,
        maks: Math.max(jumlahDiserahkan - sudahKembali, 0),
      };
    });
  }

  async function daftar(kunjunganId: string, _actor: Actor): Promise<PengembalianKunjunganDTO> {
    await pastikanKunjungan(kunjunganId);
    const [dokumen, obat] = await Promise.all([dal.list(kunjunganId), muatObat(kunjunganId)]);
    return { dokumen: dokumen.map(toDTO), bisaDikembalikan: obat };
  }

  async function simpan(kunjunganId: string, { catatan, items }: PengembalianInput, actor: Actor, permintaanId?: string) {
    await pastikanKunjungan(kunjunganId);
    const perawatPenyerah = await resolveActorNama(actor);
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const tersedia = new Map((await muatObat(kunjunganId, tx)).map((o) => [o.resepItemId, o]));
      if (new Set(items.map((i) => i.resepItemId)).size < items.length) throw Errors.validation("Satu obat cukup dicatat sekali");
      const baris = items.map(({ resepItemId, jumlah, kondisi, alasan }) => {
        const obat = tersedia.get(resepItemId);
        if (!obat) throw Errors.validation("Obat ini belum pernah diserahkan ke pasien, jadi tidak bisa dikembalikan");
        if (jumlah > obat.maks) throw Errors.validation(`${obat.namaObat} paling banyak bisa dikembalikan ${obat.maks} ${obat.satuan}`);
        const { namaObat, satuan, isHAM, isNarPsi, jumlahDiserahkan } = obat;
        return {
          resepItemId, namaObat, satuan, isHAM, isNarPsi, jumlahDispensasi: jumlahDiserahkan, jumlahKembalikan: jumlah, kondisi, alasan,
        };
      });
      return dal.create({
        id: permintaanId,
        kunjunganId,
        tanggal: rsDayKey(clock.now()),
        catatan,
        perawatPenyerah,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
        items: baris,
      }, tx);
    });
  }

  async function buat(kunjunganId: string, input: PengembalianInput, actor: Actor, permintaanId?: string): Promise<PengembalianDTO> {
    return simpanKiriman(
      async () => toDTO(await simpan(kunjunganId, input, actor, permintaanId)),
      async () => {
        const tersimpan = tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.findById(id)), "Pengembalian obat");
        return tersimpan && toDTO(tersimpan);
      },
    );
  }

  async function batalkan(kunjunganId: string, id: string, _actor: Actor): Promise<void> {
    await muat(id, kunjunganId);
    if ((await dal.batalkan(id)) === 0) throw Errors.conflict(SUDAH_DIPERIKSA);
  }

  async function daftarMasuk(_actor: Actor): Promise<PengembalianMasukDTO[]> {
    const dokumen = await dal.listMenunggu();
    const ruangan = [...new Set(dokumen.map((d) => d.kunjungan.ruanganId).filter((id): id is string => !!id))];
    const nama = new Map((await findLocationNames(ruangan)).map((l) => [l.id, l.nama]));
    return dokumen.map((d) => ({
      ...toDTO(d),
      kunjunganId: d.kunjunganId,
      noKunjungan: d.kunjungan.noKunjungan,
      noRM: d.kunjungan.pasien.noRm,
      namaPasien: d.kunjungan.pasien.nama,
      ruangan: nama.get(d.kunjungan.ruanganId ?? "") ?? null,
    }));
  }

  async function listSaksi(id: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    await muat(id);
    return listPetugasKedua(PENDAMPING_NARKOTIKA, actor, {});
  }

  async function konfirmasiSaksi(id: string, input: KonfirmasiPetugasInput, actor: Actor): Promise<BuktiPetugasDTO> {
    await muat(id);
    return petugasKeduaService.konfirmasi(input, PENDAMPING_NARKOTIKA, tujuanKembali(id), actor);
  }

  async function periksa(id: string, input: PeriksaPengembalianInput, actor: Actor): Promise<HasilPeriksaDTO> {
    const awal = await muat(id);
    const [apoteker, saksi] = await Promise.all([
      resolveActorNama(actor),
      input.buktiSaksi ? petugasKeduaService.terima(input.buktiSaksi, PENDAMPING_NARKOTIKA, tujuanKembali(id), actor) : null,
    ]);
    if (!saksi && awal.items.some((i) => i.isNarPsi)) {
      throw petugasKeduaWajib(PENDAMPING_NARKOTIKA, "pengembalian narkotika dan psikotropika");
    }
    return transaction(async (tx) => {
      await kunjunganDal.kunci(awal.kunjunganId, tx);
      const masihDraft = await tandaiBerubah(awal.kunjunganId, tx);
      const diterima = await tolakKembar(dal.terima(id, {
        apotekerPenerima: apoteker,
        apotekerUserId: actor.userId,
        verifiedAt: clock.now(),
        saksi: saksi?.nama ?? null,
        saksiPegawaiId: saksi?.pegawaiId ?? null,
        saksiBukti: saksi?.bukti ?? null,
      }, tx), "Konfirmasi saksi sudah dipakai. Minta konfirmasi sekali lagi.");
      if (diterima === 0) throw Errors.conflict(SUDAH_DIPERIKSA);
      const obat = await terimaObat(awal, input.items, { petugas: apoteker, actorId: actor.userId }, tx);
      const nota = masihDraft
        ? null
        : await koreksiPengembalian({ kunjunganId: awal.kunjunganId, pengembalianId: id, obat }, apoteker, actor, tx);
      return { ...toDTO(await muat(id, undefined, tx)), nota };
    });
  }

  async function terimaObat(
    { items }: defaultDal.PengembalianEntity, hasil: PeriksaPengembalianInput["items"], oleh: { petugas: string; actorId: string }, tx: Tx,
  ): Promise<ObatDikreditkan[]> {
    const resepItemIds = items.map((i) => i.resepItemId).filter((id): id is string => !!id);
    const [asal, batchPasien] = await Promise.all([dal.listAsalObat(resepItemIds, tx), muatBatchPasien(resepItemIds, tx)]);
    const dikreditkan: ObatDikreditkan[] = [];
    for (const item of items) {
      const dihitung = hasil.find((h) => h.id === item.id);
      if (!dihitung) throw Errors.validation(`Isi jumlah ${item.namaObat} yang diterima`);
      if (dihitung.jumlah > item.jumlahKembalikan) {
        throw Errors.validation(`${item.namaObat} tidak bisa diterima lebih dari ${item.jumlahKembalikan} ${item.satuan}`);
      }
      const obat = asal.find((a) => a.id === item.resepItemId);
      const layak = dihitung.kondisi === "Baik" && dihitung.jumlah > 0 && !!obat;
      if (layak) {
        await masukkanObat({
          tempat: { kode: obat.order.depoKode }, kodeObat: obat.kodeObat, jumlah: dihitung.jumlah, ...batchPasien(obat.id),
        }, { refType: "RESEP_RETUR", refId: obat.resepOrderId, ...oleh }, tx);
        dikreditkan.push({ resepOrderId: obat.resepOrderId, resepItemId: obat.id, jumlah: dihitung.jumlah });
      }
      await dal.terimaItem(item.id, { jumlahDiterima: dihitung.jumlah, kondisiDiterima: dihitung.kondisi, dikreditkan: layak }, tx);
    }
    return dikreditkan;
  }

  return { daftar, buat, batalkan, daftarMasuk, listSaksi, konfirmasiSaksi, periksa };
}

export const pengembalianService = makePengembalianService();
