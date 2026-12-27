import "server-only";
import { redirect } from "next/navigation";
import { actorHalaman } from "@/lib/auth/actorHalaman";

export async function requireIzin(kode: string, kembaliKe: string): Promise<void> {
  const actor = await actorHalaman();
  const boleh = actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has(kode);
  if (!boleh) redirect(kembaliKe);
}
