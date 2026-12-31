// ABAC unit-scope untuk domain klinis (FLOWS §6: scopeBy(actor) di Service, anti-IDOR).
// Membatasi akses rekam medis ke kunjungan yang unit-nya atau area rawatnya termasuk unit kerja user.
// Superuser/role global = bebas. Di luar scope → notFound (sembunyikan keberadaan, bukan 403).
//
// Dipakai domain klinis pengganti `kunjunganDal.findById` saat memuat kunjungan untuk
// keperluan rekam medis (triase/observasi/cppt/diagnosa/asesmen/…).

import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { dalamCakupan } from "@/lib/auth/aksesArea";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

type KunjunganLite = { id: string; unit: string; areaRawat: AreaRawat };

/** Lempar notFound bila kunjungan di luar unit kerja actor (anti-IDOR). */
export function assertUnitInScope(actor: Actor, kunjungan: KunjunganLite): void {
  if (!dalamCakupan(actor, kunjungan)) {
    throw Errors.notFound("Kunjungan tidak ditemukan");
  }
}

/**
 * Muat kunjungan + tegakkan unit-scope. Pengganti `kunjunganDal.findById` di domain klinis.
 * Tak ada → notFound. Di luar unit kerja → notFound (tak bocorkan keberadaan).
 */
export async function loadKunjunganInScope(
  kunjunganId: string,
  actor: Actor,
  tx?: Tx,
  opts?: {
    /** Dipanggil sebelum menolak akses di luar unit kerja (dipakai log akses RM — route()). */
    onDenied?: (k: { id: string; patientId: string; unit: string }) => void;
  },
) {
  const k = await kunjunganDal.findById(kunjunganId, tx);
  if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
  if (opts?.onDenied && !dalamCakupan(actor, k)) {
    opts.onDenied({ id: k.id, patientId: k.patientId, unit: k.unit });
  }
  assertUnitInScope(actor, k);
  return k;
}
