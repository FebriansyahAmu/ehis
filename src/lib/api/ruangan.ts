// API master/ruangan (browser) — Unit · Ruangan · Bed. Tipe DI-REUSE dari schema server.
// Vocab boundary: node FE pakai `name`, Input server pakai `nama` (Service map balik di DTO →
// `name`), jadi DTO output ⇄ node FE praktis identik (cukup di-return apa adanya). Endpoint:
// /master/unit · /master/ruangan · /master/bed (lihat API-RULES §8 · BACKEND-MASTER-SUMBER-DAYA).

import { api } from "@/lib/api/client";
import { isianBed, ruanganBaru, ruanganUbah, unitBaru, unitUbah } from "@/lib/master/ruangan/isian";
import type { OrganizationDTO, LocationDTO, BedDTO, RuanganTreeDTO } from "@/lib/schemas/ruangan";
import type {
  AnyNode, OrganizationNode, LocationNode, BedSubRecord,
} from "@/components/master/ruangan/ruanganShared";

// ── Reads ─────────────────────────────────────────────────────────────────────
/** GET /master/ruangan?view=tree → seluruh pohon (array datar, bed nested). DTO ≅ node FE. */
export async function getTree(signal?: AbortSignal): Promise<AnyNode[]> {
  const { data } = await api.get<RuanganTreeDTO>("/master/ruangan", { query: { view: "tree" }, signal });
  return data; // OrganizationDTO|LocationDTO struktural = OrganizationNode|LocationNode
}

/** GET /master/ruangan?locationType=X → list datar Ruangan satu tipe (lookup, mis. IGD). */
export async function listRuanganByType(
  locationType: LocationNode["locationType"],
  signal?: AbortSignal,
): Promise<LocationNode[]> {
  const { data } = await api.get<LocationDTO[]>("/master/ruangan", { query: { locationType }, signal });
  return data; // LocationDTO struktural = LocationNode
}

// ── Unit (Organization) ───────────────────────────────────────────────────────
export async function createUnit(node: OrganizationNode, signal?: AbortSignal): Promise<OrganizationNode> {
  const { data } = await api.post<OrganizationDTO>("/master/unit", unitBaru(node), { signal });
  return data;
}
export async function updateUnit(node: OrganizationNode, signal?: AbortSignal): Promise<OrganizationNode> {
  const { data } = await api.patch<OrganizationDTO>(
    `/master/unit/${encodeURIComponent(node.id)}`, unitUbah(node), { signal },
  );
  return data;
}
export async function deleteUnit(id: string, expectedVersion: number, signal?: AbortSignal): Promise<void> {
  await api.del(`/master/unit/${encodeURIComponent(id)}`, { query: { expectedVersion }, signal });
}

// ── Ruangan (Location) ─────────────────────────────────────────────────────────
export async function createRuangan(node: LocationNode, signal?: AbortSignal): Promise<LocationNode> {
  const { data } = await api.post<LocationDTO>("/master/ruangan", ruanganBaru(node), { signal });
  return data;
}
export async function updateRuangan(node: LocationNode, signal?: AbortSignal): Promise<LocationNode> {
  const { data } = await api.patch<LocationDTO>(
    `/master/ruangan/${encodeURIComponent(node.id)}`, ruanganUbah(node), { signal },
  );
  return data;
}
export async function deleteRuangan(id: string, expectedVersion: number, signal?: AbortSignal): Promise<void> {
  await api.del(`/master/ruangan/${encodeURIComponent(id)}`, { query: { expectedVersion }, signal });
}

// ── Bed (sub-resource Ruangan) ─────────────────────────────────────────────────
export async function addBed(locationId: string, bed: BedSubRecord, signal?: AbortSignal): Promise<BedSubRecord> {
  const { data } = await api.post<BedDTO>(
    `/master/ruangan/${encodeURIComponent(locationId)}/bed`, isianBed(bed), { signal },
  );
  return data;
}
export async function updateBed(bed: BedSubRecord, signal?: AbortSignal): Promise<BedSubRecord> {
  const { data } = await api.patch<BedDTO>(
    `/master/bed/${encodeURIComponent(bed.id)}`, isianBed(bed), { signal },
  );
  return data;
}
export async function deleteBed(bedId: string, signal?: AbortSignal): Promise<void> {
  await api.del(`/master/bed/${encodeURIComponent(bedId)}`, { signal });
}
