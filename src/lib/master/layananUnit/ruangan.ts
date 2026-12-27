import type { RuanganLayananDTO } from "@/lib/schemas/master/layananUnit/matriks";

export interface UnitInduk {
  id: string;
  nama: string;
  parentId: string | null;
  isRoot: boolean;
}

export interface RuanganAsal {
  id: string;
  kode: string;
  nama: string;
  locationType: string;
  organizationId: string;
}

const PEMISAH = " › ";

export const unitTerdekat = (jalur: string): string => jalur.split(PEMISAH).at(-1) ?? jalur;

function jalurUnit(unit: ReadonlyMap<string, UnitInduk>, id: string): string {
  const jalur: string[] = [];
  const dilewati = new Set<string>();
  let kini = unit.get(id);
  while (kini && !kini.isRoot && !dilewati.has(kini.id)) {
    dilewati.add(kini.id);
    jalur.unshift(kini.nama);
    kini = kini.parentId ? unit.get(kini.parentId) : undefined;
  }
  return jalur.join(PEMISAH) || unit.get(id)?.nama || "Tanpa unit";
}

export function susunRuangan(units: readonly UnitInduk[], ruangan: readonly RuanganAsal[]): RuanganLayananDTO[] {
  const unit = new Map(units.map((u) => [u.id, u]));
  return ruangan
    .map(({ id, kode, nama, locationType, organizationId }) => ({
      id,
      kode,
      nama,
      tipe: locationType,
      unitId: organizationId,
      unitNama: jalurUnit(unit, organizationId),
    }))
    .sort((a, b) => a.unitNama.localeCompare(b.unitNama, "id") || a.unitId.localeCompare(b.unitId) || a.nama.localeCompare(b.nama, "id"));
}
