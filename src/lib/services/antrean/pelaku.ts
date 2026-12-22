import type { Actor } from "@/lib/auth/actor";
import { resolveActorNama } from "@/lib/services/actorName";

export interface Pelaku {
  nama: string;
  userId: string;
}

export async function pelakuDari(actor: Actor): Promise<Pelaku> {
  return { nama: await resolveActorNama(actor), userId: actor.userId };
}
