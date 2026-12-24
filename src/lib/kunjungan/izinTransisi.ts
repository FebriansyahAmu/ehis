import type { KunjunganActionName } from "@/lib/schemas/kunjungan";

export type PunyaIzin = (resource: string, action: string) => boolean;

const AKSI_KLINIS: readonly KunjunganActionName[] = ["receive", "complete", "reopen"];

export const untukKlinis = (aksi: KunjunganActionName, status: string): boolean =>
  AKSI_KLINIS.includes(aksi) || (aksi === "cancel" && status === "Registered");

export const bolehTransisi = (punya: PunyaIzin, aksi: KunjunganActionName, status: string): boolean =>
  punya("registration.kunjungan", "update") ||
  (untukKlinis(aksi, status) && punya("clinical.rekammedis", "update"));
