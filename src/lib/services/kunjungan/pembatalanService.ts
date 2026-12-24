import type { Actor } from "@/lib/auth/actor";
import * as paymentDal from "@/lib/dal/billing/paymentDal";
import { hitungCatatan } from "@/lib/dal/kunjungan/catatanKlinisDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { KunjunganEntity } from "@/lib/dal/kunjunganDal";
import * as spriDal from "@/lib/dal/spri/spriDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { halanganBatal, statusBisaBatal, type KeadaanBatal } from "@/lib/kunjungan/halanganBatal";
import type { CancelEligibilityDTO, CancelKunjunganInput, KunjunganDTO } from "@/lib/schemas/kunjungan";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { bedAllocationService } from "@/lib/services/bedAllocationService";
import { assertUnitInScope } from "@/lib/services/clinicalScope";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { toKunjunganDTO } from "@/lib/services/kunjunganMapper";
import { pastikanBolehTransisi } from "./izinTransisi";

export type Kunjungan = NonNullable<KunjunganEntity>;

async function bacaKeadaan({ id, status }: Pick<Kunjungan, "id" | "status">, tx?: Tx): Promise<KeadaanBatal> {
  const catatan = await hitungCatatan(id, tx);
  const uangDiterima = await paymentDal.jumlahDiterima(id, tx);
  return { status, catatan, uangDiterima };
}

async function lepasSumberDaya(kunjunganId: string, tx: Tx): Promise<void> {
  await bedAllocationService.release(kunjunganId, tx);
  const spri = await spriDal.findConsumedByRiKunjungan(kunjunganId, tx);
  if (spri) await spriDal.revertConsumed(spri.id, spri.noReferensi ? "Terbit" : "MenungguRef", tx);
}

async function pastikanBisaBatal(kunjungan: Kunjungan, tx: Tx): Promise<void> {
  const halangan = halanganBatal(await bacaKeadaan(kunjungan, tx));
  if (halangan.length > 0) throw Errors.forbiddenState(halangan.join(". "));
}

async function gugurkan(kunjungan: Kunjungan, alasan: string, tx: Tx): Promise<void> {
  const { id, version } = kunjungan;
  await pastikanBisaBatal(kunjungan, tx);
  await lepasSumberDaya(id, tx);
  const patch = { status: "Cancelled", callState: "Idle", alasanBatal: alasan } as const;
  if ((await kunjunganDal.updateStatus(id, version, patch, tx)) === 0) throw Errors.conflictVersion();
  await pastikanBisaBatal(kunjungan, tx);
  await fhirOutbox.enqueueEncounterSync(id, "cancel", tx);
}

async function wajibAda(id: string, actor: Actor, tx?: Tx): Promise<Kunjungan> {
  const kunjungan = await kunjunganDal.findById(id, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  assertUnitInScope(actor, kunjungan);
  return kunjungan;
}

async function kelayakan(id: string, actor: Actor): Promise<CancelEligibilityDTO> {
  const kunjungan = await wajibAda(id, actor);
  const keadaan = await bacaKeadaan(kunjungan);
  const halangan = halanganBatal(keadaan);
  return {
    kunjunganId: id,
    status: kunjungan.status,
    version: kunjungan.version,
    statusCancelable: statusBisaBatal(kunjungan.status),
    activity: keadaan.catatan,
    uangDiterima: keadaan.uangDiterima,
    halangan,
    cancelable: halangan.length === 0,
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
