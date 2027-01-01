// Care-unit scope (ABAC) — turunkan unit kerja (Pegawai.unitKerja, string bebas, boleh multi)
// menjadi konteks layanan {IGD, RawatJalan, RawatInap} = nilai Kunjungan.unit. Dipakai untuk
// membatasi modul care + worklist + akses rekam medis ke unit kerja user (kecuali superuser/global).

import type { AreaRawat } from "@/lib/kunjungan/areaRawat";
import { ruangInap, ruangIntensif } from "@/lib/ruangan/jenisRuangan";

export type CareUnit = Exclude<AreaRawat, "Intensif">;

const RULES: { re: RegExp; unit: CareUnit; area: AreaRawat }[] = [
  { re: /\b(igd|ugd)\b|gawat\s*darurat|emergen/i, unit: "IGD", area: "IGD" },
  { re: /rawat\s*inap|ranap|bangsal|isolasi|perinatologi|kebidanan|bersalin/i, unit: "RawatInap", area: "RawatInap" },
  { re: /\b(icu|iccu|hcu|nicu|picu)\b|intensif/i, unit: "RawatInap", area: "Intensif" },
  { re: /rawat\s*jalan|rajal|\bpoli|klinik/i, unit: "RawatJalan", area: "RawatJalan" },
];

function cocokkan<T>(unitKerja: string | null | undefined, ambil: (aturan: (typeof RULES)[number]) => T): T[] {
  const token = (unitKerja ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  return [...new Set(token.flatMap((t) => RULES.filter(({ re }) => re.test(t)).map(ambil)))];
}

/** Pegawai.unitKerja (boleh multi, dipisah koma) → daftar CareUnit unik. */
export const careUnitsFromUnitKerja = (unitKerja: string | null | undefined): CareUnit[] => cocokkan(unitKerja, ({ unit }) => unit);

export const areaKerjaDariUnitKerja = (unitKerja: string | null | undefined): AreaRawat[] => cocokkan(unitKerja, ({ area }) => area);

export interface TempatTugas {
  careUnits: CareUnit[];
  areaKerja: AreaRawat[];
}

function areaRuangan(jenis: string): AreaRawat | null {
  if (ruangIntensif(jenis)) return "Intensif";
  if (ruangInap(jenis)) return "RawatInap";
  if (jenis === "IGD") return "IGD";
  return jenis === "Rawat_Jalan" ? "RawatJalan" : null;
}

export function tempatTugas(unitKerja: string | null | undefined, jenisRuangan: readonly string[] = []): TempatTugas {
  const ditugaskan = jenisRuangan.flatMap((jenis) => areaRuangan(jenis) ?? []);
  const unitRuangan = ditugaskan.map((area): CareUnit => (area === "Intensif" ? "RawatInap" : area));
  return {
    careUnits: [...new Set([...careUnitsFromUnitKerja(unitKerja), ...unitRuangan])],
    areaKerja: [...new Set([...areaKerjaDariUnitKerja(unitKerja), ...ditugaskan])],
  };
}

/** Bypass care-unit scope: superuser (Admin) atau role global (tak diikat unit, mis. Registrasi). */
export function unitScopeBypassed(actor: { isSuperuser: boolean; isGlobal: boolean }): boolean {
  return actor.isSuperuser || actor.isGlobal;
}

/** Aktor penunjang (Lab/Rad/Farmasi) — punya izin `ancillary.*`. Penunjang = layanan LINTAS-UNIT
 *  (melayani IGD/RI/RJ) → tak diikat careUnit untuk rekam medis yang memang lintas-unit (mis. CPPT
 *  terintegrasi, rekonsiliasi obat, baca resep). Selaras keputusan "penunjang standalone, TIDAK
 *  kena careUnit ABAC". RBAC (assertCan, jalan SEBELUM ABAC) tetap membatasi resource yang boleh
 *  disentuh — bypass ini hanya melonggarkan unit-scope, bukan memberi izin baru. */
export function isAncillaryActor(actor: { permissions: Set<string> }): boolean {
  for (const p of actor.permissions) if (p.startsWith("ancillary.")) return true;
  return false;
}

/** Boleh akses konteks unit kunjungan? Bypass = bebas; selain itu harus termasuk unit kerjanya. */
export function canAccessUnit(
  actor: { isSuperuser: boolean; isGlobal: boolean; careUnits: string[]; permissions: Set<string> },
  unit: string,
): boolean {
  return unitScopeBypassed(actor) || isAncillaryActor(actor) || actor.careUnits.includes(unit);
}
