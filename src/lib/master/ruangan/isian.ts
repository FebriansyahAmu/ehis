import type { BedSubRecord, LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { tempatObat } from "@/lib/ruangan/tempatObat";
import type { BedInput, CreateRuanganInput, CreateUnitInput, UpdateRuanganInput, UpdateUnitInput } from "@/lib/schemas/ruangan";
import { gpsInput } from "./koordinat";

const isiAtauNull = (v?: string): string | null => v?.trim() || null;

export function unitBaru(n: OrganizationNode): CreateUnitInput {
  return {
    parentId: n.parentId ?? "",
    nama: n.name,
    kode: n.kode,
    orgType: n.orgType,
    active: n.active,
    telp: isiAtauNull(n.telp) ?? undefined,
    email: isiAtauNull(n.email) ?? undefined,
    alamat: n.ikutAlamatRs ? null : n.alamat,
    gps: gpsInput(n.gps),
  };
}

export function unitUbah(n: OrganizationNode): UpdateUnitInput {
  return {
    expectedVersion: n.version ?? 0,
    parentId: n.parentId ?? undefined,
    nama: n.name,
    kode: n.kode,
    orgType: n.orgType,
    active: n.active,
    telp: isiAtauNull(n.telp),
    email: isiAtauNull(n.email),
    alamat: n.ikutAlamatRs ? null : n.alamat,
    gps: gpsInput(n.gps),
  };
}

const isianBed = (b: BedSubRecord): BedInput => ({
  id: b.baru ? undefined : b.id,
  nama: b.name,
  kode: b.kode,
  status: b.status,
});

export function ruanganBaru(n: LocationNode): CreateRuanganInput {
  return {
    parentId: n.parentId,
    nama: n.name,
    kode: n.kode,
    locationType: n.locationType,
    kelas: tempatObat(n.locationType) ? "—" : n.kelas,
    kapasitas: n.kapasitas,
    overrideAlamat: !!n.alamatOverride,
    alamatOverride: n.alamatOverride,
    beds: n.beds.map(isianBed),
  };
}

export function ruanganUbah(n: LocationNode): UpdateRuanganInput {
  return {
    ...ruanganBaru(n),
    expectedVersion: n.version ?? 0,
    active: n.active,
    alamatOverride: n.alamatOverride ?? null,
  };
}
