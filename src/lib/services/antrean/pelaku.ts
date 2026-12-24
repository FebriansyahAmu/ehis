import type { Actor } from "@/lib/auth/actor";
import { resolveActorNama } from "@/lib/services/actorName";

export interface Pelaku {
  nama: string;
  userId: string | null;
}

export const PELAKU_SISTEM: Pelaku = { nama: "Sistem", userId: null };

export async function pelakuDari(actor: Actor): Promise<Pelaku> {
  return { nama: await resolveActorNama(actor), userId: actor.userId };
}
