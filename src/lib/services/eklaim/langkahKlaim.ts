import "server-only";

/**
 * Helper bersama langkah tulis ruang kerja klaim (koding C-A06/C-A10 · import C-A09 · grouping/kunci
 * C-A07/C-A08/C-A11): penjaga versi, konteks panggilan, dan penanganan galat E-Klaim.
 *
 * Galat kelas tahap (E2009/E2011/E2039 …) = tahap lokal tertinggal dari E-Klaim → tarik `get_claim_data`
 * dulu (di dalam kunci SEP pemanggil), lalu galat dikembalikan bersama tahap sebenarnya (EKL-R11).
 */

import type { Actor } from "@/lib/auth/actor";
import { AppError, Errors } from "@/lib/errors/appError";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type { KlaimTahap } from "@/lib/schemas/eklaim/klaim";
import { resolveActorNama } from "@/lib/services/actorName";
import { indeksTahap } from "./klaimMapper";
import { adopsiDariEklaim } from "./klaimSinkronService";
import { galatDto, galatKeAppError, modeKlaim, type KonteksPanggil } from "./koneksiService";

export const MSG_VERSI = "Klaim telah diubah pengguna lain — muat ulang";

export function cekVersi(k: KlaimRow, expectedVersion: number) {
  if (k.version !== expectedVersion) throw Errors.conflictVersion(MSG_VERSI);
}

export const sudahFinalKlaim = (t: KlaimTahap) => indeksTahap(t) >= indeksTahap("Final");

export async function konteks(actor: Actor, k: KlaimRow, actorNama?: string): Promise<KonteksPanggil> {
  return { actor, actorNama: actorNama ?? (await resolveActorNama(actor)), klaimId: k.id, noSep: k.noSep, klaimMode: modeKlaim(k.mode) };
}

/**
 * Galat E-Klaim → simpan di header + lempar. Galat tahap: tarik dulu (best-effort — kegagalan tarik tidak
 * menutupi galat aslinya). Pemanggil HARUS memegang kunci SEP.
 */
export async function gagal(k: KlaimRow, pc: KonteksPanggil, e: EklaimError, method: string): Promise<never> {
  if (e.kelas === "tahap") {
    const ditarik = await adopsiDariEklaim(k, pc, pc.actor).then(
      () => true,
      () => false,
    );
    const g = galatKeAppError(e, method);
    await klaimDal.updateSistem(k.id, { galat: galatDto(e, method) });
    throw new AppError(g.code, ditarik ? `${g.message} — tahap klaim sudah disinkronkan dari E-Klaim` : g.message, g.details);
  }
  await klaimDal.updateSistem(k.id, { galat: galatDto(e, method) });
  throw galatKeAppError(e, method);
}
