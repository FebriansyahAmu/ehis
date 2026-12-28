import {
  type TindakanRecord, type TindakanKategori,
  KATEGORI_CFG, KATEGORI_ORDER, KOMPLEKSITAS_CFG,
} from "@/lib/master/tindakanMock";
import type { TindakanDTO } from "@/lib/schemas/master/tindakan";
import type { LabTestDTO } from "@/lib/schemas/master/labTest";
import type { RadCatalogDTO } from "@/lib/schemas/master/radCatalog";

export type RowKind = "tindakan" | "lab" | "rad";

export type RowKategori = TindakanKategori | "Laboratorium" | "Radiologi";

type RowKatCfg = { label: string; short: string; bg: string; text: string; dot: string };

export const ROW_KATEGORI_CFG: Record<RowKategori, RowKatCfg> = {
  ...KATEGORI_CFG,
  Laboratorium: { label: "Tindakan Laboratorium", short: "Lab", bg: "bg-cyan-50", text: "text-cyan-700", dot: "bg-cyan-500" },
  Radiologi:    { label: "Tindakan Radiologi",    short: "Rad", bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500" },
};

export const ROW_KATEGORI_ORDER: RowKategori[] = [...KATEGORI_ORDER, "Laboratorium", "Radiologi"];

export interface LayananRow {
  id: string;
  kind: RowKind;
  nama: string;
  kategori: RowKategori;
  subLabel: string;
  chip?: { label: string; bg: string; text: string };
  searchText: string;
}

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

export function tindakanRecordsFromDTO(dtos: TindakanDTO[]): TindakanRecord[] {
  return dtos.map((d) => ({
    ...d,
    nomorKptl: d.nomorKptl ?? null,
    kompleksitas: d.kompleksitas ?? null,
    spesialisDefault: d.spesialisDefault as TindakanRecord["spesialisDefault"],
  }));
}
