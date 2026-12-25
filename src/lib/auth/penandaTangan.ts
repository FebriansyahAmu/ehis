import type { Actor } from "./actor";

export const bisaMenandatangani = ({ isSuperuser, isGlobal, roles }: Pick<Actor, "isSuperuser" | "isGlobal" | "roles">): boolean =>
  isSuperuser || isGlobal || roles.includes("Dokter");
