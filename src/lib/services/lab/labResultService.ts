import { transaction } from "@/lib/db/prisma";
import { susunBaris, type FlagHasil } from "@/lib/lab/aturanHasil";
import { hitungUmur } from "@/lib/pasien/usia";
import { rsDayKey, rsTimeZone } from "@/lib/time/rsTime";
import * as defaultDal from "@/lib/dal/lab/labResultDal";
import * as labOrderDal from "@/lib/dal/lab/labOrderDal";
import { assertActorAssignedToLab, resolveValidatorNama } from "@/lib/services/lab/labAssignment";
import { susunHasil } from "@/lib/services/lab/susunHasil";
import { labTestService } from "@/lib/services/master/labTestService";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { systemClock, type Clock } from "@/lib/core/clock";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import type {
  SaveLabResultInput, ValidateLabResultInput, LabResultDTO, LabValueDTO, CriticalNotifDTO,
} from "@/lib/schemas/lab/labResult";
import type { LabOrderWorklistEntity } from "@/lib/dal/lab/labOrderDal";
import type { LabResultEntity } from "@/lib/dal/lab/labResultDal";

type Dal = typeof defaultDal;

type ValueEntity = LabResultEntity["values"][number];

// Status order yang boleh entry hasil → transisi ke Divalidasi.
const ENTRY_STATES = ["Diterima", "Sampel Diterima", "Dianalisa"] as const;

export function toValueDTO(v: ValueEntity): LabValueDTO {
  return {
    id: v.id,
    rowKey: v.rowKey,
    labTestId: v.labTestId ?? null,
    labParameterId: v.labParameterId ?? null,
    kodeTes: v.kodeTes,
    nama: v.nama,
    kategori: v.kategori,
    nilai: v.nilai ?? null,
    satuan: v.satuan,
    rujukanStr: v.rujukanStr,
    nilaiMin: v.nilaiMin ?? null,
    nilaiMax: v.nilaiMax ?? null,
    criticalLow: v.criticalLow ?? null,
    criticalHigh: v.criticalHigh ?? null,
    flag: v.flag as FlagHasil | null,
    urutan: v.urutan,
  };
}

function toDTO(e: LabResultEntity): LabResultDTO {
  return {
    id: e.id,
    labOrderId: e.labOrderId,
    kunjunganId: e.kunjunganId,
    analis: e.analis,
    catatan: e.catatan ?? null,
    criticalNotifs: (e.criticalNotifs as CriticalNotifDTO[] | null) ?? [],
    values: e.values.map(toValueDTO),
    validator: e.validator ?? null,
    catatanValidator: e.catatanValidator ?? null,
    validatedAt: e.validatedAt ? e.validatedAt.toISOString() : null,
    createdAt: e.createdAt.toISOString(),
  };
}

export function makeLabResultService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  /** Hasil terbaru utk 1 order (null bila belum ada). */
  async function getHasil(labId: string, _actor: Actor): Promise<LabResultDTO | null> {
    const order = await labOrderDal.findById(labId);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    const row = await dal.findLatestByOrder(labId);
    return row ? toDTO(row) : null;
  }

  /** Hasil terbaru utk 1 order DALAM kunjungan (read klinis — Riwayat Order Lab). Verifikasi
   *  order ∈ kunjungan (anti-IDOR; ABAC careUnit ditegakkan route() via params kunjungan). */
  async function getHasilForKunjungan(
    kunjunganId: string,
    labId: string,
    _actor: Actor,
  ): Promise<LabResultDTO | null> {
    const order = await labOrderDal.findById(labId);
    if (!order || order.deletedAt || order.kunjunganId !== kunjunganId) {
      throw Errors.notFound("Order lab tidak ditemukan");
    }
    const row = await dal.findLatestByOrder(labId);
    return row ? toDTO(row) : null;
  }

  async function barisOrder({ items, diterimaAt, createdAt, kunjungan: { pasien } }: LabOrderWorklistEntity) {
    const katalog = await labTestService.getByIds([...new Set(items.flatMap(({ labTestId }) => labTestId ?? []))]);
    return susunBaris(
      items.map((it) => ({ id: it.id, labTestId: it.labTestId, kode: it.kodeTes, nama: it.namaTes, kategori: it.kategori })),
      katalog,
      { gender: pasien.gender as "L" | "P", umur: hitungUmur(pasien.tanggalLahir?.toISOString(), rsDayKey(diterimaAt ?? createdAt)) },
    );
  }

  /** Simpan entry hasil + transisi order → Divalidasi (atomik). */
  async function catatHasil(
    labId: string, input: SaveLabResultInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<LabResultEntity> {
    const order = await labOrderDal.findByIdWithKunjungan(labId);
    if (!order) throw Errors.notFound("Order lab tidak ditemukan");
    if (!ENTRY_STATES.includes(order.status as (typeof ENTRY_STATES)[number])) {
      throw Errors.conflict("Order belum siap entry hasil atau sudah divalidasi");
    }
    // ABAC SDM Assignment — analis HARUS ter-assign ke Lab (superuser/global bypass).
    await assertActorAssignedToLab(actor, order.labKode);
    const jam = clock.now().toLocaleTimeString("id-ID", { timeZone: rsTimeZone(), hour: "2-digit", minute: "2-digit" });
    const [analis, baris] = await Promise.all([resolveActorNama(actor), barisOrder(order)]);
    const hasil = susunHasil(baris, input, jam);

    return transaction(async (tx) => {
      const row = await dal.create(
        {
          id: permintaanId,
          labOrderId: labId,
          kunjunganId: order.kunjunganId,
          analis,
          authorUserId: actor.userId,
          authorPegawaiId: actor.pegawaiId,
          catatan: input.catatan ?? null,
          ...hasil,
        },
        tx,
      );
      const n = await labOrderDal.transition(labId, [...ENTRY_STATES], "Divalidasi", tx);
      if (n === 0) throw Errors.conflict("Status order berubah — muat ulang halaman");
      return row;
    });
  }

  async function saveHasil(
    labId: string, input: SaveLabResultInput, actor: Actor, permintaanId?: string,
  ): Promise<LabResultDTO> {
    return toDTO(await simpanKiriman(
      () => catatHasil(labId, input, actor, permintaanId),
      () => kirimanMilik(permintaanId, actor, (id) => dal.findKiriman(id, labId)),
    ));
  }

  /** Validasi hasil (SpPK) — stamp validator + transisi order Divalidasi → Selesai (atomik). */
  async function stempelValidasi(labId: string, input: ValidateLabResultInput, actor: Actor): Promise<LabResultEntity> {
    const order = await labOrderDal.findById(labId);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    if (order.status !== "Divalidasi") throw Errors.conflict("Order belum siap divalidasi atau sudah selesai");
    const latest = await dal.findLatestByOrder(labId);
    if (!latest) throw Errors.conflict("Belum ada hasil untuk divalidasi");
    // ABAC SDM Assignment — validator HARUS dokter ter-assign Lab (nama diturunkan dari roster,
    // anti-spoof). Superuser/global boleh nama bebas/fallback actor.
    const validator = await resolveValidatorNama(
      actor,
      order.labKode,
      { pegawaiId: input.validatorPegawaiId, nama: input.validator },
      () => resolveActorNama(actor),
    );

    return transaction(async (tx) => {
      const c = await dal.stampValidation(
        latest.id,
        {
          validator,
          validatorUserId: actor.userId,
          catatanValidator: input.catatanValidator ?? null,
          validatedAt: clock.now(),
        },
        tx,
      );
      if (c === 0) throw Errors.conflict("Hasil sudah divalidasi");
      const n = await labOrderDal.transition(labId, ["Divalidasi"], "Selesai", tx);
      if (n === 0) throw Errors.conflict("Status order berubah — muat ulang halaman");
      // SatuSehat (FH6/R4): hasil tervalidasi ikut job sinkron kunjungan (outbox).
      await fhirOutbox.enqueueEncounterSync(order.kunjunganId, "diagnostic", tx);
      const fresh = await dal.findLatestByOrder(labId);
      if (!fresh) throw Errors.internal("Gagal memuat hasil pasca-validasi");
      return fresh;
    });
  }

  async function validasiSerupa(labId: string, { catatanValidator }: ValidateLabResultInput, actor: Actor) {
    const hasil = await dal.findLatestByOrder(labId);
    const serupa = hasil?.validatedAt && hasil.validatorUserId === actor.userId && hasil.catatanValidator === (catatanValidator ?? null);
    return serupa ? hasil : null;
  }

  async function validate(labId: string, input: ValidateLabResultInput, actor: Actor): Promise<LabResultDTO> {
    return toDTO(await simpanKiriman(
      () => stempelValidasi(labId, input, actor),
      () => validasiSerupa(labId, input, actor),
    ));
  }

  return { getHasil, getHasilForKunjungan, saveHasil, validate };
}

export const labResultService = makeLabResultService();
