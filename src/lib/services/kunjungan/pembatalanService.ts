import type { Actor } from "@/lib/auth/actor";
import { hitungCatatan } from "@/lib/dal/kunjungan/catatanKlinisDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { KunjunganEntity } from "@/lib/dal/kunjunganDal";
import * as spriDal from "@/lib/dal/spri/spriDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { totalCatatan } from "@/lib/kunjungan/catatanKlinis";
import type { CancelEligibilityDTO, CancelKunjunganInput, KunjunganDTO } from "@/lib/schemas/kunjungan";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { bedAllocationService } from "@/lib/services/bedAllocationService";
import { assertUnitInScope } from "@/lib/services/clinicalScope";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { toKunjunganDTO } from "@/lib/services/kunjunganMapper";
import { pastikanBolehTransisi } from "./izinTransisi";

export type Kunjungan = NonNullable<KunjunganEntity>;

const BISA_DIBATALKAN = ["Registered", "Queued", "InService"];
const SUDAH_DILAYANI =
  "Kunjungan tidak dapat dibatalkan karena sudah ada catatan rekam medis, tindakan, atau order. Akhiri lewat Selesaikan Kunjungan. Bila yang tercatat hanya order yang keliru, batalkan ordernya dahulu";

async function lepasSumberDaya(kunjunganId: string, tx: Tx): Promise<void> {
  await bedAllocationService.release(kunjunganId, tx);
  const spri = await spriDal.findConsumedByRiKunjungan(kunjunganId, tx);
  if (spri) await spriDal.revertConsumed(spri.id, spri.noReferensi ? "Terbit" : "MenungguRef", tx);
}

async function gugurkan(kunjungan: Kunjungan, alasan: string, tx: Tx): Promise<void> {
  const { id, status, version } = kunjungan;
  if (!BISA_DIBATALKAN.includes(status)) {
    throw Errors.forbiddenState(`Kunjungan berstatus ${status} tidak dapat dibatalkan`);
  }
  if (totalCatatan(await hitungCatatan(id, tx)) > 0) throw Errors.forbiddenState(SUDAH_DILAYANI);
  await lepasSumberDaya(id, tx);
  const patch = { status: "Cancelled", callState: "Idle", alasanBatal: alasan } as const;
  if ((await kunjunganDal.updateStatus(id, version, patch, tx)) === 0) throw Errors.conflictVersion();
  await fhirOutbox.enqueueEncounterSync(id, "cancel", tx);
}

async function wajibAda(id: string, actor: Actor, tx?: Tx): Promise<Kunjungan> {
  const kunjungan = await kunjunganDal.findById(id, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  assertUnitInScope(actor, kunjungan);
  return kunjungan;
}

async function kelayakan(id: string, actor: Actor): Promise<CancelEligibilityDTO> {
  const { status, version } = await wajibAda(id, actor);
  const activity = await hitungCatatan(id);
  const total = totalCatatan(activity);
  const statusCancelable = BISA_DIBATALKAN.includes(status);
  return {
    kunjunganId: id,
    status,
    version,
    statusCancelable,
    activity,
    totalActivity: total,
    cancelable: statusCancelable && total === 0,
  };
}

async function batalkan(
  id: string,
  { alasan, expectedVersion }: CancelKunjunganInput,
  actor: Actor,
): Promise<KunjunganDTO> {
  return transaction(async (tx) => {
    const kunjungan = await wajibAda(id, actor, tx);
    pastikanBolehTransisi(actor, "cancel", kunjungan.status);
    if (expectedVersion !== undefined && kunjungan.version !== expectedVersion) throw Errors.conflictVersion();
    await gugurkan(kunjungan, alasan, tx);
    if (kunjungan.antreanKodebooking) await antreanKunjunganService.ikutiKunjungan(id, "cancel", actor, tx, { alasan });
    return toKunjunganDTO(await wajibAda(id, actor, tx));
  });
}

export const pembatalanService = { gugurkan, kelayakan, batalkan };
