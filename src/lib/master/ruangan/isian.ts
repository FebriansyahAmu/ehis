import type { BedSubRecord, LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import type {
  CreateBedInput, CreateRuanganInput, CreateUnitInput, UpdateBedInput, UpdateRuanganInput, UpdateUnitInput,
} from "@/lib/schemas/ruangan";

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
    gps: n.gps,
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
    gps: n.gps ?? null,
  };
}

export function ruanganBaru(n: LocationNode): CreateRuanganInput {
  return {
    parentId: n.parentId,
    nama: n.name,
    kode: n.kode,
    locationType: n.locationType,
    kelas: n.kelas,
    kapasitas: n.kapasitas,
    overrideAlamat: !!n.alamatOverride,
    alamatOverride: n.alamatOverride,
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

export const isianBed = (b: BedSubRecord): CreateBedInput & UpdateBedInput => ({
  nama: b.name,
  kode: b.kode,
  status: b.status,
});
