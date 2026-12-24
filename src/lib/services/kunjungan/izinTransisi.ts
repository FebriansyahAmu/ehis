import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { bolehTransisi, untukKlinis } from "@/lib/kunjungan/izinTransisi";
import type { KunjunganActionName } from "@/lib/schemas/kunjungan";

export function pastikanBolehTransisi(actor: Actor, aksi: KunjunganActionName, status: string): void {
  const semua = actor.isSuperuser || actor.permissions.has("*");
  const punya = (resource: string, action: string) => semua || actor.permissions.has(`${resource}:${action}`);
  if (bolehTransisi(punya, aksi, status)) return;
  throw Errors.forbidden(
    untukKlinis(aksi, status)
      ? "Tidak punya izin untuk aksi ini (perlu clinical.rekammedis:update atau registration.kunjungan:update)"
      : "Tidak punya izin registration.kunjungan:update",
  );
}
