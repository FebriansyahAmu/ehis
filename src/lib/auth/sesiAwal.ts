import "server-only";
import { getServerActor } from "@/lib/auth/actor";
import { authService } from "@/lib/services/authService";
import type { SessionDTO } from "@/lib/schemas/auth";

export async function ambilSesiAwal(): Promise<SessionDTO | null> {
  try {
    const actor = await getServerActor();
    return await authService.getSession(actor.userId);
  } catch {
    return null;
  }
}
