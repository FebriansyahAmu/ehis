import type { Actor } from "@/lib/auth/actor";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as defaultDal from "@/lib/dal/lab/labOrderDal";
import * as layananDal from "@/lib/dal/master/layananUnitLabDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { alasanTolakTulis } from "@/lib/kunjungan/tulisRekamMedis";
import { putusanTambahan, type SampelAda } from "@/lib/lab/tambahan";
import type { LabOrderDTO } from "@/lib/schemas/lab/labOrder";
import type { TambahanLabDTO, TambahanLabInput, TesTambahanDTO } from "@/lib/schemas/lab/tambahan";
import type { LabTestDTO } from "@/lib/schemas/master/labTest";
import { resolveActorNama } from "@/lib/services/actorName";
import { listDokterKunjungan, pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { labTestService } from "@/lib/services/master/labTestService";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { assertActorAssignedToLab } from "./labAssignment";
import { toDTO } from "./labOrderService";

type Order = defaultDal.LabOrderEntity;

const TANPA_SAMPEL: Readonly<Record<string, string>> = {
  Menunggu: "Sampel order ini belum diterima Laboratorium.",
  Dibatalkan: "Order ini sudah dibatalkan.",
  Ditolak: "Sampel order ini ditolak, jadi tidak bisa dipakai lagi.",
};

const idTes = (orders: readonly Order[]): string[] => [...new Set(orders.flatMap((o) => o.items.flatMap(({ labTestId }) => labTestId ?? [])))];

const berlaku = (orders: readonly Order[]) => orders.filter((o) => o.status !== "Dibatalkan" && o.status !== "Ditolak");

export function makeTambahanLabService({ dal = defaultDal, kini = () => new Date() }: { dal?: typeof defaultDal; kini?: () => Date } = {}) {
  async function wajibOrder(id: string, tx?: Tx): Promise<Order> {
    const order = await dal.findById(id, tx);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    return order;
  }

  async function konteks(labOrderId: string) {
    const dibuka = await wajibOrder(labOrderId);
    const asal = dibuka.tambahanDariId ? await wajibOrder(dibuka.tambahanDariId) : dibuka;
    const [kunjungan, dibuat] = await Promise.all([kunjunganDal.findById(asal.kunjunganId), dal.listTambahan(asal.id)]);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const sudahAda = new Set(idTes([asal, ...berlaku(dibuat)]));
    const sampel: SampelAda = {
      diterimaAt: asal.diterimaAt ?? asal.createdAt,
      spesimen: (await labTestService.getByIds(idTes([asal]))).map((t) => t.spesimen),
    };
    return { asal, kunjungan, dibuat, sudahAda, sampel, halangan: TANPA_SAMPEL[asal.status] ?? alasanTolakTulis(kunjungan) };
  }

  const putuskan = ({ spesimen, batasTambahanJam }: LabTestDTO, sampel: SampelAda) =>
    putusanTambahan({ spesimen, batasJam: batasTambahanJam }, sampel, kini());

  async function idLayanan({ labKode }: Order): Promise<string[]> {
    const layananLab = await layananDal.listAssignedLabTest({ ruanganKode: labKode ?? undefined, tarif: [] });
    return [...new Set(layananLab.map((r) => r.labTest.id))];
  }

  async function muatTes({ asal, kunjungan, sudahAda, sampel }: Awaited<ReturnType<typeof konteks>>): Promise<TesTambahanDTO[]> {
    const ids = (await idLayanan(asal)).filter((id) => !sudahAda.has(id));
    const [tes, layanan] = await Promise.all([labTestService.getByIds(ids), katalogOrderService.lab(kunjungan, ids)]);
    return tes
      .map((t) => ({
        id: t.id,
        nama: t.nama,
        kategori: t.kategori,
        waktuTunggu: t.waktuTunggu ?? null,
        harga: layanan(t.id, t.nama)?.tarif?.harga ?? null,
        putusan: putuskan(t, sampel),
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }

  async function muat(labOrderId: string): Promise<TambahanLabDTO> {
    const isi = await konteks(labOrderId);
    const [tes, dokter] = await Promise.all([muatTes(isi), listDokterKunjungan(isi.asal.kunjunganId)]);
    return { kunjunganId: isi.asal.kunjunganId, sampelAt: isi.sampel.diterimaAt.toISOString(), halangan: isi.halangan, tes, dokter, dibuat: isi.dibuat.map(toDTO) };
  }

  function periksaTes(tes: readonly LabTestDTO[], sampel: SampelAda, alasan: string | undefined) {
    const putusan = tes.map((t) => ({ nama: t.nama, ...putuskan(t, sampel) }));
    const ditolak = putusan.filter((p) => p.izin === "tolak");
    if (ditolak.length > 0) throw Errors.validation(ditolak.map((p) => `${p.nama}: ${p.sebab}`).join(" "));
    if (!alasan && putusan.some((p) => p.izin === "alasan")) throw Errors.validation("Tulis alasan sampelnya masih layak dipakai");
  }

  async function kunciSampel({ id, kunjunganId }: Order, tes: readonly string[], tx: Tx): Promise<void> {
    await kunjunganDal.kunci(kunjunganId, tx);
    const asal = await wajibOrder(id, tx);
    if (TANPA_SAMPEL[asal.status]) throw Errors.conflict(TANPA_SAMPEL[asal.status]);
    const sudahAda = idTes([asal, ...berlaku(await dal.listTambahan(id, tx))]);
    if (tes.some((t) => sudahAda.includes(t))) throw Errors.conflict("Ada pemeriksaan yang sudah ada di order ini. Muat ulang daftarnya.");
  }

  async function simpan(labOrderId: string, input: TambahanLabInput, actor: Actor, id: string | undefined): Promise<Order> {
    const { asal, kunjungan, sampel, halangan } = await konteks(labOrderId);
    await assertActorAssignedToLab(actor, asal.labKode);
    if (halangan) throw Errors.conflict(halangan);
    const ids = [...new Set(input.tes)];
    const [tes, tersedia, layanan, dokter, penulis] = await Promise.all([
      labTestService.getByIds(ids),
      idLayanan(asal),
      katalogOrderService.lab(kunjungan, ids),
      pastikanDokter(input.dokterId, "Dokter yang meminta", "dokterId"),
      resolveActorNama(actor),
    ]);
    if (tes.length < ids.length || ids.some((t) => !tersedia.includes(t))) {
      throw Errors.conflict("Ada pemeriksaan yang tidak lagi tersedia di laboratorium ini. Muat ulang daftarnya.");
    }
    periksaTes(tes, sampel, input.alasan);
    return transaction(async (tx) => {
      await kunciSampel(asal, ids, tx);
      return dal.create({
        id,
        kunjunganId: asal.kunjunganId,
        jenis: "Tambahan",
        tambahanDariId: asal.id,
        labKode: asal.labKode,
        labNama: asal.labNama,
        catatan: input.alasan,
        prioritas: asal.prioritas,
        status: "Diterima",
        penulis,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
        pemintaId: dokter.pegawaiId,
        peminta: dokter.nama,
        caraMinta: input.cara,
        diterimaAt: sampel.diterimaAt,
        diterimaOleh: asal.diterimaOleh ?? penulis,
        diterimaOlehPegawaiId: asal.diterimaOlehPegawaiId ?? actor.pegawaiId,
        items: tes.map((t) => ({
          labTestId: t.id,
          kodeTes: t.kode,
          namaTes: t.nama,
          kategori: t.kategori,
          waktuTunggu: t.waktuTunggu,
          harga: layanan(t.id, t.nama)?.tarif?.harga,
        })),
      }, tx);
    });
  }

  async function buat(labOrderId: string, input: TambahanLabInput, actor: Actor, permintaanId?: string): Promise<LabOrderDTO> {
    return toDTO(await simpanKiriman(
      () => simpan(labOrderId, input, actor, permintaanId),
      () => kirimanMilik(permintaanId, actor, dal.findById),
    ));
  }

  return { muat, buat };
}

export const tambahanLabService = makeTambahanLabService();
