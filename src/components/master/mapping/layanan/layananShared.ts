import {
  type TindakanRecord, type TindakanKategori,
  KATEGORI_CFG, KATEGORI_ORDER, KOMPLEKSITAS_CFG,
} from "@/lib/master/tindakanMock";
import type { TindakanDTO } from "@/lib/schemas/master/tindakan";
import type { LabTestDTO } from "@/lib/schemas/master/labTest";
import type { RadCatalogDTO } from "@/lib/schemas/master/radCatalog";
import type { AnyNode, LocationNode } from "@/components/master/ruangan/ruanganShared";
import { tempatObat } from "@/lib/ruangan/tempatObat";

// ── Types ─────────────────────────────────────────────────

export type LayananMap = Record<string, string[]>;

export interface LayananUnit {
  id: string;
  kode: string;
  nama: string;
  short: string;
  category: "Klinis" | "Poli" | "Penunjang";
  unitId: string;
  unitNama: string;
}

/** Warna per jenis unit — dipakai header kolom matrix + panel tree filter (sumber tunggal). */
export const UNIT_CATEGORY_CFG: Record<
  LayananUnit["category"],
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  Klinis:    { label: "Klinis",    bg: "bg-rose-50",   text: "text-rose-700",   border: "border-rose-200",   dot: "bg-rose-500" },
  Poli:      { label: "Poli",      bg: "bg-sky-50",    text: "text-sky-700",    border: "border-sky-200",    dot: "bg-sky-500" },
  Penunjang: { label: "Penunjang", bg: "bg-amber-50",  text: "text-amber-800",  border: "border-amber-200",  dot: "bg-amber-500" },
};

export const UNIT_CATEGORY_ORDER: LayananUnit["category"][] = ["Klinis", "Poli", "Penunjang"];

export type RowKind = "tindakan" | "lab" | "rad";

/** Pseudo-kategori untuk grup Lab & Rad — disisipkan setelah semua kategori tindakan. */
export type RowKategori = TindakanKategori | "Laboratorium" | "Radiologi";

type RowKatCfg = { label: string; short: string; bg: string; text: string; dot: string };

export const ROW_KATEGORI_CFG: Record<RowKategori, RowKatCfg> = {
  ...KATEGORI_CFG,
  Laboratorium: { label: "Tindakan Laboratorium", short: "Lab", bg: "bg-cyan-50", text: "text-cyan-700", dot: "bg-cyan-500" },
  Radiologi:    { label: "Tindakan Radiologi",    short: "Rad", bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500" },
};

export const ROW_KATEGORI_ORDER: RowKategori[] = [...KATEGORI_ORDER, "Laboratorium", "Radiologi"];

/** Satu baris matriks (tindakan atau tes lab) — bentuk seragam untuk render + filter. */
export interface LayananRow {
  id: string;
  kind: RowKind;
  nama: string;
  kategori: RowKategori;
  /** Baris kedua: kode tindakan, atau (lab) kode/kategori internal. */
  subLabel: string;
  /** Badge kecil: kompleksitas tindakan, atau jumlah parameter lab. */
  chip?: { label: string; bg: string; text: string };
  /** Teks ter-precompute (lowercase) untuk pencarian bebas-jenis. */
  searchText: string;
}

/** Katalog tindakan → baris matriks (kategori = kategori tindakan, chip = kompleksitas). */
export function rowsFromTindakan(records: TindakanRecord[]): LayananRow[] {
  return records.map((t) => {
    const kCfg = t.kompleksitas ? KOMPLEKSITAS_CFG[t.kompleksitas] : null;
    return {
      id: t.id,
      kind: "tindakan" as const,
      nama: t.nama,
      kategori: t.kategori,
      subLabel: t.kode,
      chip: kCfg ? { label: kCfg.label, bg: kCfg.bg, text: kCfg.text } : undefined,
      searchText: `${t.nama} ${t.kode}`.toLowerCase(),
    };
  });
}

/** Katalog lab → baris matriks (semua di grup "Laboratorium", chip = jumlah parameter). */
export function rowsFromLab(tests: LabTestDTO[]): LayananRow[] {
  return tests.map((t) => {
    const n = t.parameters.length;
    return {
      id: t.id,
      kind: "lab" as const,
      nama: t.nama,
      kategori: "Laboratorium" as const,
      subLabel: t.kode ? t.kode : t.kategori,
      chip: { label: `${n} par`, bg: "bg-cyan-50", text: "text-cyan-700" },
      searchText: `${t.nama} ${t.kode} ${t.kategori}`.toLowerCase(),
    };
  });
}

/** Katalog radiologi → baris matriks (semua di grup "Radiologi", chip = modalitas FHIR). */
export function rowsFromRad(items: RadCatalogDTO[]): LayananRow[] {
  return items.map((r) => ({
    id: r.id,
    kind: "rad" as const,
    nama: r.nama,
    kategori: "Radiologi" as const,
    subLabel: r.kode || r.modalitas,
    chip: { label: r.modalitas, bg: "bg-rose-50", text: "text-rose-700" },
    searchText: `${r.nama} ${r.kode} ${r.kodeIcd ?? ""} ${r.modalitas}`.toLowerCase(),
  }));
}

/** Grup baris per RowKategori (urutan tetap ROW_KATEGORI_ORDER; semua kunci di-seed kosong). */
export function groupRowsByKategori(rows: LayananRow[]): Map<RowKategori, LayananRow[]> {
  const map = new Map<RowKategori, LayananRow[]>();
  for (const cat of ROW_KATEGORI_ORDER) map.set(cat, []);
  for (const r of rows) {
    const arr = map.get(r.kategori);
    if (arr) arr.push(r);
    else map.set(r.kategori, [r]);
  }
  return map;
}

// ── Derive dari master ────────────────────────────────────

export function unitCategory(lt: string): LayananUnit["category"] {
  if (lt === "Rawat_Jalan") return "Poli";
  if (lt === "Penunjang" || lt === "Laboratorium" || lt === "Radiologi") return "Penunjang";
  return "Klinis"; // IGD/ICU/HCU/Isolasi/Rawat_Inap/OK/Farmasi/Gudang
}

// Label kolom sempit: pakai kode bila ringkas, else inisial nama.
function unitShort(kode: string, nama: string): string {
  if (kode && kode.length <= 9) return kode;
  return nama.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 5).toUpperCase();
}

/**
 * Kolom unit = Location (Ruangan) AKTIF dari tree master Unit & Ruangan — selaras
 * pola SDM Assignment (`ruanganFromTree`). Organization (Unit) & Bed tidak masuk.
 */
export function unitsFromTree(tree: AnyNode[]): LayananUnit[] {
  const namaUnit = new Map(tree.map((n) => [n.id, n.name]));
  return tree
    .filter((n): n is LocationNode => n.type === "Location" && n.active !== false && !tempatObat((n as LocationNode).locationType))
    .map((n) => ({
      id: n.id,
      kode: n.kode,
      nama: n.name,
      short: unitShort(n.kode, n.name),
      category: unitCategory(n.locationType),
      unitId: n.parentId ?? "",
      unitNama: namaUnit.get(n.parentId ?? "") ?? "Tanpa unit",
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

/** DTO katalog tindakan (API) → TindakanRecord FE (narrow spesialisDefault). */
export function tindakanRecordsFromDTO(dtos: TindakanDTO[]): TindakanRecord[] {
  return dtos.map((d) => ({
    ...d,
    nomorKptl: d.nomorKptl ?? null,
    kompleksitas: d.kompleksitas ?? null,
    spesialisDefault: d.spesialisDefault as TindakanRecord["spesialisDefault"],
  }));
}

/** Set/unset keberadaan satu kode di array (imutabel). */
export function setPresence(arr: string[], unitKode: string, present: boolean): string[] {
  const has = arr.includes(unitKode);
  if (present && !has) return [...arr, unitKode];
  if (!present && has) return arr.filter((k) => k !== unitKode);
  return arr;
}

// ── Helpers ───────────────────────────────────────────────

export function hasLayanan(map: LayananMap, rowId: string, unitKode: string): boolean {
  return (map[rowId] ?? []).includes(unitKode);
}

export function countUnitPerRow(map: LayananMap, rowId: string): number {
  return (map[rowId] ?? []).length;
}

export function countRowsPerUnit(map: LayananMap, unitKode: string): number {
  return Object.values(map).filter((arr) => arr.includes(unitKode)).length;
}

export function countAllLayanan(map: LayananMap): number {
  return Object.values(map).reduce((sum, arr) => sum + arr.length, 0);
}
