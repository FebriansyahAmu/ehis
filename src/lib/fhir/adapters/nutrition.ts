/**
 * Adapter `medicalrecord.gizi_instruksi` → FHIR `NutritionOrder` (SATUSEHAT Rawat Inap, data diet).
 * Fungsi murni. Contoh resmi: docs/fhir-postman/bundles/bundle-rawat-inap.json (entri NutritionOrder).
 *
 * - Instruksi diet selama dirawat = `intent: "order"` (arahan diet untuk instalasi gizi). Contoh resmi
 *   bundle RI memakai `proposal` untuk REKOMENDASI DIET PULANG (dirujuk Composition) — belum dibuat (FG-161).
 * - Status: berlaku → active · diganti instruksi baru → completed · dihentikan → revoked.
 * - Puasa: NutritionOrder tak punya elemen puasa khusus → dikirim tanpa jenis diet/bentuk, alasan di
 *   `oralDiet.instruction`.
 * - Kode jenis diet & bentuk makanan = katalog Lampiran 10/11 (src/lib/gizi/katalogGizi.ts).
 */

import {
  BENTUK_BY_KEY, DIET_BY_KEY, JALUR_ENTERAL_LABEL, ZAT_GIZI,
  type BentukKey, type JalurEnteral, type Kode,
} from "@/lib/gizi/katalogGizi";
import { toFhirDateTime, type FhirResourceBase } from "../fhirShared";

type Ref = { ihsId: string; nama: string };
type FhirRes = FhirResourceBase & Record<string, unknown>;

export interface LocalInstruksiDiet {
  id: string;
  waktuMulai: Date;
  puasa: boolean;
  alasanPuasa: string | null;
  jenisDiet: string[];
  jenisDietLain: string | null;
  bentuk: string | null;
  rute: string;
  enteral: { jalur?: string; formula?: string; volumeMl?: number; frekuensi?: number; kecepatanMlJam?: number | null } | null;
  frekuensiUtama: number;
  frekuensiSelingan: number;
  target: Record<string, number | null | undefined>;
  pantangan: string | null;
  instruksi: string | null;
  statusAkhir: string | null; // null = berlaku · diganti · dihentikan
  berakhirAt: Date | null;
}

export interface NutritionRefs {
  patient: Ref;
  encounter: { ihsId: string; display: string };
}

const UCUM = "http://unitsofmeasure.org";
const SATUAN_UCUM: Record<string, { unit: string; code: string }> = {
  kkal: { unit: "kcal", code: "kcal" },
  g: { unit: "g", code: "g" },
  mg: { unit: "mg", code: "mg" },
};

type CodeableConcept = { coding?: { system: string; code: string; display: string }[]; text?: string };
const cc = (k: Kode, text?: string): CodeableConcept => ({ coding: [{ system: k.sistem, code: k.kode, display: k.display }], ...(text ? { text } : {}) });

const STATUS: Record<string, string> = { diganti: "completed", dihentikan: "revoked" };

export function toFhirNutritionOrder(n: LocalInstruksiDiet, r: NutritionRefs, orderer?: Ref): FhirRes {
  const types: CodeableConcept[] = n.puasa ? [] : n.jenisDiet.map((k) => DIET_BY_KEY[k]).filter(Boolean).map((d) => cc(d.kode, d.label));
  if (!n.puasa && n.jenisDietLain?.trim()) types.push({ text: n.jenisDietLain.trim() });

  const bentuk = n.bentuk ? BENTUK_BY_KEY[n.bentuk as BentukKey] : undefined;
  const nutrient = ZAT_GIZI.flatMap((z) => {
    const v = n.target[z.key];
    if (typeof v !== "number" || !(v > 0)) return [];
    const u = SATUAN_UCUM[z.satuan];
    return [{ modifier: cc(z.kode, z.label), amount: { value: v, unit: u.unit, system: UCUM, code: u.code } }];
  });

  const oral = n.rute !== "enteral";
  const instruction = [
    n.puasa ? `Puasa${n.alasanPuasa ? `: ${n.alasanPuasa}` : ""}` : "",
    oral && !n.puasa ? `${n.frekuensiUtama}x makan utama, ${n.frekuensiSelingan}x selingan per hari` : "",
    n.instruksi?.trim() ?? "",
  ].filter(Boolean).join(". ");

  const e = n.enteral;
  const enteral = n.rute !== "oral" && e?.formula
    ? {
        baseFormulaProductName: e.formula,
        routeofAdministration: { text: JALUR_ENTERAL_LABEL[e.jalur as JalurEnteral] ?? e.jalur ?? "Enteral" },
        ...(e.volumeMl && e.frekuensi
          ? {
              administration: [{
                schedule: { repeat: { frequency: e.frekuensi, period: 1, periodUnit: "d" } },
                quantity: { value: e.volumeMl, unit: "mL", system: UCUM, code: "mL" },
                ...(e.kecepatanMlJam ? { rateQuantity: { value: e.kecepatanMlJam, unit: "mL/h", system: UCUM, code: "mL/h" } } : {}),
              }],
              maxVolumeToDeliver: { value: e.volumeMl * e.frekuensi, unit: "mL", system: UCUM, code: "mL" },
            }
          : {}),
      }
    : undefined;

  const oralDiet = oral || n.puasa
    ? {
        ...(types.length ? { type: types } : {}),
        ...(oral && !n.puasa && n.frekuensiUtama > 0
          ? { schedule: [{ repeat: { frequency: n.frekuensiUtama + n.frekuensiSelingan, period: 1, periodUnit: "d" } }] }
          : {}),
        ...(nutrient.length ? { nutrient } : {}),
        ...(bentuk && !n.puasa ? { texture: [{ modifier: cc(bentuk.kode, bentuk.label) }] } : {}),
        ...(instruction ? { instruction } : {}),
      }
    : undefined;

  return {
    resourceType: "NutritionOrder",
    status: n.statusAkhir ? STATUS[n.statusAkhir] ?? "completed" : "active",
    intent: "order",
    patient: { reference: `Patient/${r.patient.ihsId}`, display: r.patient.nama },
    encounter: { reference: `Encounter/${r.encounter.ihsId}`, display: r.encounter.display },
    dateTime: toFhirDateTime(n.waktuMulai),
    ...(orderer ? { orderer: { reference: `Practitioner/${orderer.ihsId}`, display: orderer.nama } } : {}),
    // Pantangan masih teks bebas → belum bisa excludeFoodModifier berkode (wajib CodeableConcept SNOMED).
    ...(n.pantangan?.trim() ? { note: [{ text: `Pantangan: ${n.pantangan.trim()}` }] } : {}),
    ...(oralDiet && Object.keys(oralDiet).length ? { oralDiet } : {}),
    ...(enteral ? { enteralFormula: enteral } : {}),
  };
}
