import "server-only";
import { redirect } from "next/navigation";
import { getServerActor, sesiDitolak, type Actor } from "@/lib/auth/actor";

export async function actorHalaman(): Promise<Actor> {
  try {
    return await getServerActor();
  } catch (e) {
    if (sesiDitolak(e)) redirect("/");
    throw e;
  }
}
