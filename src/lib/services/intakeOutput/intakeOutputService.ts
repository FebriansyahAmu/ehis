import type { Actor } from "@/lib/auth/actor";
import { ringkasPerHari, type IwlManual } from "@/lib/cairan/balans";
import * as defaultDal from "@/lib/dal/intakeOutput/intakeOutputDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as observationDal from "@/lib/dal/observationDal";
import { Errors } from "@/lib/errors/appError";
import { galatWaktu } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type {
  IOEntryDTO, IOEntryInput, IOKategori, IOTargetDTO, IOTargetInput, IOTipe, IntakeOutputDTO, IwlManualInput,
} from "@/lib/schemas/intakeOutput/intakeOutput";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import type { AturanShift } from "@/lib/shift/jamShift";
import { parseClientDateTime, rsJam, rsJamDinding } from "@/lib/time/rsTime";

type Dal = typeof defaultDal;

const entriDTO = (e: defaultDal.EntryEntity, aturan: AturanShift): IOEntryDTO => ({
  id: e.id,
  pada: e.waktu.toISOString(),
  waktu: rsJam(e.waktu),
  ...dinasSaat(aturan, e.waktu),
  tipe: e.tipe as IOTipe,
  kategori: e.kategori as IOKategori,
  subKategori: e.subKategori,
  volume: e.volume,
  catatan: e.catatan,
  pencatat: e.pencatat,
});

const targetDTO = (t: defaultDal.TargetEntity): IOTargetDTO => ({
  restriksiIntake: t.restriksiIntake,
  targetBalance: t.targetBalance,
  catatan: t.catatan,
  updatedBy: t.updatedBy,
  updatedAt: t.createdAt.toISOString(),
});

const penulis = (actor: Actor) => ({ authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId });

const iwlDTO = ({ tanggal, volume, pencatat }: defaultDal.IwlEntity): IwlManual => ({ tanggal, volume, pencatat });

export function makeIntakeOutputService(deps: { dal?: Dal; kini?: () => Date } = {}) {
  const dal = deps.dal ?? defaultDal;
  const kini = deps.kini ?? (() => new Date());

  async function wajibKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return { ...k, mulai: k.dilayaniAt ?? k.waktuKunjungan };
  }

  async function get(kunjunganId: string): Promise<IntakeOutputDTO> {
    const kunjungan = await wajibKunjungan(kunjunganId);
    const [aturan, entries, target, iwl, ukuran] = await Promise.all([
      muatAturanShift(), dal.listEntries(kunjunganId), dal.latestTarget(kunjunganId), dal.listIwl(kunjunganId),
      observationDal.suhuDanBerat(kunjunganId),
    ]);
    return {
      entries: entries.map((e) => entriDTO(e, aturan)),
      target: target && targetDTO(target),
      pengukuran: ringkasPerHari(ukuran.map((u) => ({ tanggal: dinasSaat(aturan, u.waktuObservasi).tanggal, beratBadan: u.beratBadan, suhu: u.suhu }))),
      iwlManual: iwl.map(iwlDTO),
      aturanShift: aturan,
      masa: { mulai: rsJamDinding(kunjungan.mulai), akhir: kunjungan.selesaiAt && rsJamDinding(kunjungan.selesaiAt) },
    };
  }

  async function addEntry(kunjunganId: string, input: IOEntryInput, actor: Actor, permintaanId?: string): Promise<IOEntryDTO> {
    const [kunjungan, aturan] = await Promise.all([wajibKunjungan(kunjunganId), muatAturanShift()]);
    const waktu = parseClientDateTime(input.waktu);
    if (!waktu) throw Errors.validation("Jam pencatatan tidak valid");
    const galat = galatWaktu(waktu, kini(), kunjungan.mulai);
    if (galat) throw Errors.validation(galat);
    const baris = await simpanKiriman(
      async () => dal.createEntry({
        id: permintaanId,
        kunjunganId,
        tipe: input.tipe,
        kategori: input.kategori,
        subKategori: input.subKategori ?? "",
        volume: input.volume,
        shift: dinasSaat(aturan, waktu).shift,
        catatan: input.catatan ?? "",
        waktu,
        pencatat: await resolveActorNama(actor),
        ...penulis(actor),
      }),
      async () => tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.entriKiriman(id, kunjunganId)), "Catatan cairan"),
    );
    return entriDTO(baris, aturan);
  }

  async function removeEntry(kunjunganId: string, itemId: string): Promise<void> {
    const item = await dal.findEntryById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) throw Errors.notFound("Catatan cairan tidak ditemukan");
    await dal.softDeleteEntry(itemId);
  }

  async function setTarget(kunjunganId: string, input: IOTargetInput, actor: Actor, permintaanId?: string): Promise<IOTargetDTO> {
    await wajibKunjungan(kunjunganId);
    return targetDTO(await simpanKiriman(
      async () => dal.createTarget({
        id: permintaanId,
        kunjunganId,
        restriksiIntake: input.restriksiIntake,
        targetBalance: input.targetBalance,
        catatan: input.catatan ?? "",
        updatedBy: await resolveActorNama(actor),
        ...penulis(actor),
      }),
      () => kirimanMilik(permintaanId, actor, (id) => dal.targetKiriman(id, kunjunganId)),
    ));
  }

  async function setIwl(kunjunganId: string, input: IwlManualInput, actor: Actor, permintaanId?: string): Promise<IwlManual> {
    const [kunjungan, aturan] = await Promise.all([wajibKunjungan(kunjunganId), muatAturanShift()]);
    const awal = dinasSaat(aturan, kunjungan.mulai).tanggal;
    if (input.tanggal < awal || input.tanggal > dinasSaat(aturan, kini()).tanggal) throw Errors.validation("Tanggal IWL di luar masa rawat");
    return iwlDTO(await simpanKiriman(
      async () => dal.createIwl({ id: permintaanId, kunjunganId, ...input, pencatat: await resolveActorNama(actor), ...penulis(actor) }),
      () => kirimanMilik(permintaanId, actor, (id) => dal.iwlKiriman(id, kunjunganId)),
    ));
  }

  return { get, addEntry, removeEntry, setTarget, setIwl };
}

export const intakeOutputService = makeIntakeOutputService();
