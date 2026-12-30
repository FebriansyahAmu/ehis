/**
 * Adapter `encounter.Kunjungan` → FHIR `Encounter` (FH3). Fungsi murni; semua IHS id sudah
 * di-resolve oleh pemanggil.
 *
 * Status: InService → in-progress · Completed/Closed/Billed/Claimed → finished · Cancelled → cancelled.
 * statusHistory: arrived [waktuKunjungan → dilayaniAt] → in-progress [dilayaniAt → selesaiAt] → finished
 * (urutan dijamin `encounterTimeline`); IGD dengan triase: arrived → triaged [waktuTriase → dilayaniAt] →
 * in-progress (contoh resmi IGD).
 * Saat finished (S2, docs/fhir-mapping/L01): `length` · `diagnosis` CC (keluhan, L03) + DD + AD (L13, S6a) ·
 * `dischargeDisposition` (L24, meninggal exp-lt48h/exp-gt48h). `classHistory` selalu; `location` = satu entri per tempat yang ditempati, berurutan.
 * Contoh resmi: docs/fhir-postman/resources/Encounter.json + bundles/*.json (entry Encounter).
 */

import { orgIdentifierSystem, toFhirDateTime, type FhirResourceBase } from "../fhirShared";
import {
  DIAGNOSIS_ROLE, ENCOUNTER_CLASS, KELAS_RANK, SERVICE_CLASS_INPATIENT, SERVICE_CLASS_OUTPATIENT_REGULER,
  UPGRADE_CLASS, dischargeDispositionOf, lookup, type KunjunganUnit, type UpgradeClass,
} from "../conceptMap";
import { lamaKunjunganOf } from "../links/encounterFinal";
import { periodeLokasi, type LokasiRawat } from "../links/lokasiRawat";

export type EncounterStatus = "arrived" | "in-progress" | "finished" | "cancelled";

export interface LocalEncounter {
  noKunjungan: string;
  unit: KunjunganUnit;
  status: string;
  waktuKunjungan: Date;
  dilayaniAt: Date | null;
  selesaiAt: Date | null;
  /** Kelas KAMAR (RI) · kelas hak · titipan — untuk extension ServiceClass. */
  kelas: string | null;
  kelasHak: string | null;
  titipan: boolean;
  /** Waktu triase pertama (IGD) — menyisipkan status `triaged` di statusHistory. */
  triagedAt?: Date | null;
  /** Disposisi berlaku (Pulang/Rawat_Inap/Rujuk/Meninggal/APS) bila selesai. */
  disposisi?: { jenis: string; rujukTujuan: string | null; instruksi: string; waktuKeluar?: Date } | null;
}

export interface EncounterRefs {
  orgId: string;
  patient: { ihsId: string; nama: string };
  practitioner?: { ihsId: string; nama: string };
  locations?: (Omit<LokasiRawat, "ruanganId"> & { ihsId: string; nama: string })[];
  /** Condition diagnosis terpetakan (L13, use DD) — wajib untuk status finished (FG-27). */
  diagnoses?: { ihsId: string; display: string; rank: number }[];
  /** Condition keluhan utama (L03, use CC) — wajib untuk status finished [V semua playbook]. */
  chiefComplaint?: { ihsId: string; display: string };
  /** Condition diagnosa masuk (L13, use AD) — opsional, dari `kunjungan.kode_icd_masuk` (S6a). */
  admissionDiagnosis?: { ihsId: string; display: string };
}

export interface FhirEncounter extends FhirResourceBase {
  resourceType: "Encounter";
  [k: string]: unknown;
}

const FINISHED = new Set(["Completed", "Closed", "Billed", "Claimed"]);

/** Status FHIR dari status kunjungan; null = belum layak dikirim (belum diterima). */
export function encounterStatusOf(status: string): EncounterStatus | null {
  if (status === "InService") return "in-progress";
  if (FINISHED.has(status)) return "finished";
  if (status === "Cancelled") return "cancelled";
  return null;
}

function serviceClassExtension(e: LocalEncounter, kelasLokasi: string | null) {
  const inpatient = e.unit === "RawatInap";
  const kelas = inpatient ? lookup(SERVICE_CLASS_INPATIENT, kelasLokasi) : SERVICE_CLASS_OUTPATIENT_REGULER;
  if (!kelas) return undefined; // RI tanpa kelas terpetakan (ICU/HCU/Isolasi) → tanpa extension (FG-28)

  let upgrade: UpgradeClass = "kelas-tetap";
  const kamar = lookup(KELAS_RANK, kelasLokasi);
  const hak = lookup(KELAS_RANK, e.kelasHak);
  if (inpatient && e.titipan) upgrade = "titip-rawat";
  else if (inpatient && kamar && hak) {
    if (kamar > hak) upgrade = "naik-kelas";
    else if (kamar < hak) upgrade = "turun-kelas";
  }

  return [{
    url: "https://fhir.kemkes.go.id/r4/StructureDefinition/ServiceClass",
    extension: [
      { url: "value", valueCodeableConcept: { coding: [kelas] } },
      { url: "upgradeClassIndicator", valueCodeableConcept: { coding: [UPGRADE_CLASS[upgrade]] } },
    ],
  }];
}

type TimelineSrc = Pick<LocalEncounter, "waktuKunjungan" | "dilayaniAt" | "selesaiAt">;

/**
 * Garis waktu Encounter yang dijamin urut (datang ≤ dilayani ≤ selesai). SatuSehat menolak
 * `statusHistory.period` dengan start > end (FHIRPath `per-1`) dan menolak SELURUH Bundle.
 *
 * Kenapa bisa terbalik: data sebelum perbaikan zona waktu (2026-11-21, `lib/time/rsTime`) menyimpan
 * `waktuKunjungan` sebagai jam dinding berlabel UTC, sedangkan `dilayaniAt` = waktu nyata saat Terima,
 * sehingga jam daftar tampak 7–9 jam LEBIH LAMBAT. Data baru sudah instan nyata; penjaga ini tetap
 * untuk data lama yang belum dikoreksi & jam yang diketik petugas secara keliru. Bila terbalik, awal
 * kunjungan dikirim = jam diterima (tak pernah memajukan waktu); idem jam selesai < jam diterima.
 * `adjusted` = catatan untuk pratinjau konsol.
 */
export function encounterTimeline(e: TimelineSrc, status: EncounterStatus) {
  const served = e.dilayaniAt ?? e.waktuKunjungan;
  const arrived = e.waktuKunjungan.getTime() > served.getTime() ? served : e.waktuKunjungan;
  const rawDone = status === "finished" ? (e.selesaiAt ?? served) : null;
  const done = rawDone && rawDone.getTime() < served.getTime() ? served : rawDone;
  const adjusted: string[] = [];
  if (arrived !== e.waktuKunjungan) {
    adjusted.push("Jam kunjungan dari form pendaftaran lebih lambat dari jam diterima (kemungkinan selisih zona waktu) — awal kunjungan dikirim = jam diterima");
  }
  if (done !== rawDone) {
    adjusted.push("Jam selesai lebih awal dari jam diterima — akhir kunjungan dikirim = jam diterima");
  }
  return { arrived, served, done, adjusted };
}

export function toFhirEncounter(e: LocalEncounter, refs: EncounterRefs, status: EncounterStatus): FhirEncounter {
  const t = toFhirDateTime;
  const { arrived, served, done } = encounterTimeline(e, status);

  // `triaged` hanya bila waktu triase berada di antara datang dan dilayani (data janggal → dilewati).
  const triaged = e.unit === "IGD" && e.triagedAt
    && e.triagedAt.getTime() >= arrived.getTime() && e.triagedAt.getTime() <= served.getTime()
    ? e.triagedAt : null;

  const history: { status: EncounterStatus | "triaged"; period: { start: string; end?: string } }[] = [
    { status: "arrived", period: { start: t(arrived), end: t(triaged ?? served) } },
  ];
  if (triaged) history.push({ status: "triaged", period: { start: t(triaged), end: t(served) } });
  if (status === "in-progress" || status === "finished") {
    history.push({ status: "in-progress", period: { start: t(served), ...(done ? { end: t(done) } : {}) } });
  }
  if (done) history.push({ status: "finished", period: { start: t(done), end: t(done) } });
  if (status === "cancelled") history.push({ status: "cancelled", period: { start: t(served) } });

  const period = { start: t(arrived), ...(done ? { end: t(done) } : {}) };
  // Waktu keluar menurut disposisi (lebih tepat dari selesaiAt untuk batas 48 jam meninggal).
  const keluar = e.disposisi?.waktuKeluar ?? done;
  const disp = status === "finished" && e.disposisi && keluar
    ? dischargeDispositionOf(e.disposisi.jenis, arrived, keluar)
    : undefined;
  const dispText = e.disposisi?.jenis === "Rujuk" && e.disposisi.rujukTujuan
    ? `Rujuk ke ${e.disposisi.rujukTujuan}`
    : e.disposisi?.jenis === "Rawat_Inap"
      ? "Pasien dipindahkan ke rawat inap" // teks contoh resmi IGD untuk `oth`
      : e.disposisi?.instruksi || undefined;
  const location = (refs.locations ?? []).flatMap((l) => {
    const p = periodeLokasi(l, { datang: arrived, pulang: done });
    if (!p) return [];
    const serviceClass = serviceClassExtension(e, l.kelas);
    return [{
      location: { reference: `Location/${l.ihsId}`, display: l.nama },
      period: { start: t(p.start), ...(p.end ? { end: t(p.end) } : {}) },
      ...(serviceClass ? { extension: serviceClass } : {}),
    }];
  });

  const diagnosis = status === "finished"
    ? [
        ...(refs.diagnoses ?? []).map((d) => ({
          condition: { reference: `Condition/${d.ihsId}`, display: d.display },
          use: { coding: [DIAGNOSIS_ROLE.DD] },
          rank: d.rank,
        })),
        ...(refs.admissionDiagnosis ? [{
          condition: { reference: `Condition/${refs.admissionDiagnosis.ihsId}`, display: refs.admissionDiagnosis.display },
          use: { coding: [DIAGNOSIS_ROLE.AD] },
        }] : []),
        ...(refs.chiefComplaint ? [{
          condition: { reference: `Condition/${refs.chiefComplaint.ihsId}`, display: refs.chiefComplaint.display },
          use: { coding: [DIAGNOSIS_ROLE.CC] },
        }] : []),
      ]
    : [];

  return {
    resourceType: "Encounter",
    identifier: [{ system: orgIdentifierSystem("encounter", refs.orgId), value: e.noKunjungan }],
    status,
    statusHistory: history,
    class: ENCOUNTER_CLASS[e.unit],
    // Wajib di playbook; 1 entri (perubahan class mis. IGD→OBSENC belum ada sumbernya di EHIS).
    classHistory: [{ class: ENCOUNTER_CLASS[e.unit], period }],
    subject: { reference: `Patient/${refs.patient.ihsId}`, display: refs.patient.nama },
    ...(refs.practitioner ? {
      participant: [{
        type: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-ParticipationType", code: "ATND", display: "attender" }] }],
        individual: { reference: `Practitioner/${refs.practitioner.ihsId}`, display: refs.practitioner.nama },
      }],
    } : {}),
    period,
    ...(done ? { length: lamaKunjunganOf(e.unit, arrived, done) } : {}),
    ...(location.length ? { location } : {}),
    ...(diagnosis.length ? { diagnosis } : {}),
    ...(disp ? {
      hospitalization: {
        dischargeDisposition: {
          coding: [disp],
          ...(dispText ? { text: dispText } : {}),
        },
      },
    } : {}),
    serviceProvider: { reference: `Organization/${refs.orgId}` },
  };
}
