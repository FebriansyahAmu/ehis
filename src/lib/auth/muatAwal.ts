import "server-only";
import { assertCan, getServerActor, type Actor } from "@/lib/auth/actor";

export type MuatAwal = <T>(resource: string, ambil: (actor: Actor) => Promise<T>) => Promise<T | undefined>;

export async function siapkanMuatAwal(): Promise<MuatAwal> {
  const actor = await getServerActor().catch(() => null);

  return async (resource, ambil) => {
    if (!actor) return undefined;
    try {
      assertCan(actor, resource, "read");
      return await ambil(actor);
    } catch {
      return undefined;
    }
  };
}
