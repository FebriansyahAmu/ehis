import "server-only";
import { redirect } from "next/navigation";
import { getServerActor, type Actor } from "@/lib/auth/actor";

export async function requireIzin(kode: string, kembaliKe: string): Promise<void> {
  let actor: Actor;
  try {
    actor = await getServerActor();
  } catch {
    redirect("/");
  }
  const boleh = actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has(kode);
  if (!boleh) redirect(kembaliKe);
}
