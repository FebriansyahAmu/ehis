// FH3–FH7 — Sinkron 1 kunjungan ke SatuSehat (dipanggil outbox worker, aktor sistem). Payload
// dibangun dari state TERKINI dan dikirim lewat ResourceSink (FH7):
//   bundle (default) : semua resource → 1 Bundle transaction (atomik: semua masuk / tidak sama sekali).
//   single           : per resource (POST/PUT langsung).
//
// Urutan (wajib karena referensi — docs/fhir-mapping/FLOW.md §3):
//   A) Encounter dipastikan ada (in-progress bila belum pernah terkirim) — entry pertama bundle.
//   B) Keluhan utama CC (L03) · diagnosa masuk AD (L13) · klinis (FH4) · rantai obat (FH5) · diagnostik (FH6) ·
//      NutritionOrder diet RI (FG-161) · rencana (L15–L25) · kondisi pulang (L24).
//   D) Composition resume (FH7).
//   C) Encounter final: status target + diagnosis CC, AD & DD + length + dischargeDisposition.
// Gerbang "blokir finished" (S2/S6a): tanpa CC, tanpa diagnosis, atau Utama ≠ 1 → Encounter tetap in-progress + Issue
// `syarat-finished`. Mode single: `finished` juga ditahan bila Condition gagal (FG-27).
//
// Prasyarat referensi (R15): Patient (di-resolve otomatis bila belum), Practitioner DPJP & Location
// ruangan (WAJIB sudah onboarding FH1 — bila belum, job gagal non-retry; antre ulang manual).
//
// `previewEncounter` menjalankan logika yang SAMA dengan PreviewSink (tanpa jaringan, tanpa tulis):
// konsol melihat persis resource apa yang akan/sudah dikirim, prasyarat yang kurang tidak
// menghentikan pratinjau — dicatat sebagai `blockers` dengan referensi placeholder.

import "server-only";
import { getSatuSehatConfig } from "@/lib/fhir/server/config";
import { encounterStatusOf, encounterTimeline, toFhirEncounter, type EncounterStatus, type LocalEncounter } from "@/lib/fhir/adapters/encounter";
import { addSectionRef, mergeSectionRefs, toFhirComposition } from "@/lib/fhir/adapters/composition";
import { toFhirChiefComplaint, toFhirKondisiPulang } from "@/lib/fhir/adapters/encounterCondition";
import {
  orgIdentifierSystem, type Bundle, type FhirError, type FhirResourceBase, type SatuSehatMode,
} from "@/lib/fhir/fhirShared";
import type { Issue } from "@/lib/fhir/links/types";
import { diagnosaFinalOf, diagnosaMasukOf, diagnosaUtamaOf, indeksIcd10 } from "@/lib/fhir/links/diagnosa";
import { toFhirDiagnosaMasuk } from "@/lib/fhir/adapters/clinical";
import {
  ccLocalId, finishedBlockers, keluhanUtamaOf, kondisiPulangLocalId, kondisiPulangOf,
} from "@/lib/fhir/links/encounterFinal";
import * as resourceMapDal from "@/lib/dal/fhir/resourceMapDal";
import * as src from "@/lib/dal/fhir/encounterSourceDal";
import * as clinicalSrc from "@/lib/dal/fhir/clinicalSourceDal";
import { ensurePatientIhs } from "./patientIhsService";
import { fhirRequest } from "./transport";
import { makePreviewSink, makeSink, type FlushResult, type PreviewItem, type PreviewSink, type ResourceSink } from "./resourceSink";
import { syncClinical, type SyncRef } from "./clinicalSyncService";
import { syncMedication } from "./medicationSyncService";
import { syncDiagnostic } from "./diagnosticSyncService";
import { syncNutrition } from "./nutritionSyncService";
import { syncRencana } from "./rencanaSyncService";
import { syncAnamnesisFisik } from "./anamnesisSyncService";
import { loadEncounterSnapshot } from "./encounterSnapshot";
import type { auditActorOf } from "./audit";

export type JobResult =
  | { kind: "acked"; refs: SyncRef[]; notes?: string[] }
  | { kind: "skipped"; reason: string }
  | { kind: "failed"; message: string; retryable: boolean; error?: FhirError };

type Ref = { ihsId: string; nama: string };
type Failure = { resourceType: string; message: string; retryable: boolean };
type Audit = ReturnType<typeof auditActorOf>;

/** Referensi yang belum terpetakan saat pratinjau (tidak pernah ikut terkirim). */
export const UNMAPPED_REF = "(belum-terpetakan)";

export interface EncounterPlan {
  /** Status Encounter target; null = kunjungan belum layak dikirim (lihat `skipReason`). */
  target: EncounterStatus | null;
  skipReason?: string;
  /** Prasyarat yang kurang — job nyata akan GAGAL sampai dilengkapi. */
  blockers: string[];
  /** Info non-blokir (mis. pasien akan di-resolve otomatis by NIK saat kirim). */
  infos: string[];
  /**
   * Catatan untuk konsol: penyesuaian non-blokir (jam kunjungan dikoreksi, diet tanpa orderer) lalu
   * teks ringkas item yang ditahan (= `issues[].message`, dipertahankan untuk tampilan lama).
   */
  notes: string[];
  /** Item ditahan gerbang readiness per link (kode kosong, nakes tanpa IHS, …) — FLOW.md §4. */
  issues: Issue[];
  items: PreviewItem[];
}

export function syncEncounter(kunjunganId: string, audit: Audit): Promise<JobResult> {
  return runEncounter(kunjunganId, audit, null).then((r) => r.result);
}

/** Alur builder yang sama dengan job, memakai sink pemanggil (kirim satu resource — TargetedSink). */
export function runEncounterWithSink(kunjunganId: string, audit: Audit, sink: ResourceSink) {
  return runEncounter(kunjunganId, audit, null, sink);
}

export async function previewEncounter(kunjunganId: string, audit: Audit): Promise<EncounterPlan> {
  const sink = makePreviewSink(getSatuSehatConfig().mode);
  const { result, blockers, infos, notes, issues, target } = await runEncounter(kunjunganId, audit, sink);
  return {
    target,
    ...(result.kind === "skipped" ? { skipReason: result.reason } : {}),
    blockers,
    infos,
    notes: [...notes, ...issues.map((i) => i.message)],
    issues,
    items: result.kind === "skipped" ? [] : sink.items(),
  };
}

interface EncounterRun {
  result: JobResult;
  blockers: string[];
  infos: string[];
  /** Catatan non-blokir (bukan item ditahan) — ikut `notes` sync_log & pratinjau. */
  notes: string[];
  issues: Issue[];
  target: EncounterStatus | null;
}

async function runEncounter(
  kunjunganId: string,
  audit: Audit,
  preview: PreviewSink | null,
  sinkOverride?: ResourceSink,
): Promise<EncounterRun> {
  const blockers: string[] = [];
  const infos: string[] = [];
  const notes: string[] = [];
  const issues: Issue[] = [];
  let target: EncounterStatus | null = null;
  const done = (result: JobResult): EncounterRun => ({ result, blockers, infos, notes, issues, target });

  const k = await src.getKunjungan(kunjunganId);
  if (!k) return done({ kind: "skipped", reason: "Kunjungan tidak ditemukan / dihapus" });

  target = encounterStatusOf(k.status);
  if (!target) return done({ kind: "skipped", reason: `Status ${k.status} belum dikirim (menunggu diterima)` });

  const { mode: env, orgId, syncMode } = getSatuSehatConfig();
  let existing = await resourceMapDal.findByLocal(env, "Encounter", k.id);
  if (!existing && !preview) {
    const found = await resolveEncounter(env, orgId, k, audit);
    if (!found.ok) return done({ kind: "failed", message: found.message, retryable: found.retryable });
    existing = found.row;
  }
  if (target === "cancelled" && !existing) return done({ kind: "skipped", reason: "Dibatalkan sebelum pernah terkirim" });

  // ── Referensi ──
  let patientIhs: string;
  if (preview) {
    // Pratinjau tak memanggil SatuSehat: pakai peta yang ada, resolve NIK terjadi saat kirim nyata.
    const m = await resourceMapDal.findByLocal(env, "Patient", k.patientId);
    patientIhs = m?.ihsId ?? UNMAPPED_REF;
    if (!m) infos.push("Pasien belum punya IHS Patient — di-resolve otomatis by NIK saat dikirim (gagal bila tanpa NIK / tak terdaftar)");
  } else {
    const patient = await ensurePatientIhs(k.patientId, audit);
    if (!patient.ok) return done({ kind: "failed", message: patient.message, retryable: patient.retryable });
    patientIhs = patient.ihsId;
  }

  const missing: string[] = [];
  let practitioner: Ref | undefined;
  if (k.dpjpId) {
    const d = await src.getDokter(k.dpjpId);
    const m = d ? await resourceMapDal.findByLocal(env, "Practitioner", d.pegawaiId) : null;
    if (d && m) {
      const p = d.pegawai;
      practitioner = { ihsId: m.ihsId, nama: [p.gelarDepan, p.namaLengkap, p.gelarBelakang].filter(Boolean).join(" ") };
    } else missing.push("DPJP belum terpetakan ke Practitioner — jalankan Prerequisites langkah 4 (Nomor IHS Tenaga Kesehatan)");
  } else missing.push("Kunjungan tanpa DPJP (Practitioner)");

  let location: Ref | undefined;
  if (k.ruanganId) {
    const [r, m] = await Promise.all([src.getRuangan(k.ruanganId), resourceMapDal.findByLocal(env, "Location", k.ruanganId)]);
    if (r && m) location = { ihsId: m.ihsId, nama: r.nama };
    else missing.push("Ruangan belum terpetakan ke Location — jalankan Prerequisites langkah 3 (Registrasi Struktur Lokasi)");
  } else missing.push("Kunjungan tanpa ruangan (Location)");

  // Kunjungan yang dibatalkan cukup ubah status — referensi lain tak wajib lengkap.
  if (missing.length && target !== "cancelled") {
    if (!preview) return done({ kind: "failed", message: missing.join("; "), retryable: false });
    blockers.push(...missing);
    practitioner ??= { ihsId: UNMAPPED_REF, nama: "DPJP" };
    location ??= { ihsId: UNMAPPED_REF, nama: "Ruangan" };
  }

  const local: LocalEncounter = {
    noKunjungan: k.noKunjungan,
    unit: k.unit,
    status: k.status,
    waktuKunjungan: k.waktuKunjungan,
    dilayaniAt: k.dilayaniAt,
    selesaiAt: k.selesaiAt,
    kelas: k.kelas,
    kelasHak: k.kelasHak,
    titipan: k.titipan,
    disposisi: k.disposisiRiwayat[0] ?? null,
  };
  const patientRef: Ref = { ihsId: patientIhs, nama: k.pasien.nama };
  const baseRefs = { orgId, patient: patientRef, practitioner, location };
  const sink = preview ?? sinkOverride ?? makeSink(syncMode, env, audit, k.id);
  const sendEncounter = (
    status: EncounterStatus,
    diagnoses: { ihsId: string; display: string; rank: number }[] = [],
    chiefComplaint?: { ihsId: string; display: string },
    admissionDiagnosis?: { ihsId: string; display: string },
  ) => sink.submit({
    localType: "Encounter", localId: k.id,
    resource: toFhirEncounter(local, { ...baseRefs, diagnoses, chiefComplaint, admissionDiagnosis }, status),
  });

  const refs: SyncRef[] = [];
  const failures: Failure[] = [];
  notes.push(...encounterTimeline(local, target).adjusted);

  // ── Batal: cukup status cancelled ──
  if (target === "cancelled") {
    const r = await sendEncounter("cancelled");
    if (!r?.ok) return done(fail(r?.ok === false ? r.error : undefined, "Gagal membatalkan Encounter"));
    refs.push({ resourceType: "Encounter", localId: k.id, ihsId: r.ihsId, op: r.op });
    return done(finish(await sink.flush(), refs, failures, issues, notes));
  }

  // ── Snapshot sumber: 1 putaran query paralel, dibagi ke semua builder (FLOW §2 ①) ──
  const snap = await loadEncounterSnapshot(k.id);
  const dxFinal = diagnosaFinalOf(snap.diagnosa);
  local.triagedAt = snap.triaseWaktu; // statusHistory `triaged` (IGD)

  // ── Fase 1: pastikan Encounter ada ──
  let encounterIhs = existing?.ihsId;
  if (!encounterIhs) {
    const r = await sendEncounter("in-progress");
    if (!r?.ok) return done(fail(r?.ok === false ? r.error : undefined, "Gagal membuat Encounter"));
    encounterIhs = r.ihsId; // bundle: `urn:uuid:…` sementara
  }
  const encounterRef: Ref = { ihsId: encounterIhs, nama: `Kunjungan ${k.pasien.nama} (${k.noKunjungan})` };
  const clinicalRefs = { orgId, patient: patientRef, encounter: { ihsId: encounterIhs, display: encounterRef.nama } };

  /** Kirim 1 Condition tingkat kunjungan; ihsId bila terkirim/tak berubah, undefined bila gagal. */
  const submitCondition = async (localId: string, resource: FhirResourceBase) => {
    const r = await sink.submit({ localType: "Condition", localId, resource });
    if (r?.ok) {
      refs.push({ resourceType: "Condition", localId, ihsId: r.ihsId, op: r.op });
      return r.ihsId;
    }
    if (r) failures.push({ resourceType: "Condition", message: r.error.message, retryable: r.error.retryable });
    return undefined;
  };

  // ── Fase B1: keluhan utama → Condition chief-complaint (L03) ──
  let chiefComplaint: { ihsId: string; display: string } | undefined;
  const cc = keluhanUtamaOf(k.id, snap.anamnesis);
  if (!cc.ok) issues.push(cc.issue);
  else {
    const recorder = await authorOf(env, snap.anamnesis?.authorPegawaiId ?? null);
    const ihsId = await submitCondition(ccLocalId(k.id), toFhirChiefComplaint(cc.data, clinicalRefs, recorder));
    if (ihsId) chiefComplaint = { ihsId, display: cc.data.display };
  }

  // ── Fase B1: diagnosa masuk → Condition encounter-diagnosis, Encounter.diagnosis AD (L13, S6a) ──
  let admissionDiagnosis: { ihsId: string; display: string } | undefined;
  const icd = indeksIcd10(snap.icd10.icd);
  const masuk = diagnosaMasukOf(k.id, snap.icd10.kodeIcdMasuk, icd, k.waktuKunjungan);
  if (masuk && !masuk.ok) issues.push(masuk.issue);
  else if (masuk) {
    const ihsId = await submitCondition(masuk.item.localId, toFhirDiagnosaMasuk(masuk.item, clinicalRefs));
    if (ihsId) admissionDiagnosis = { ihsId, display: `${masuk.item.kode} ${masuk.item.display}` };
  }

  // ── Fase B1/B2: riwayat penyakit pribadi & keluarga (L04 · L05) + head-to-toe (L10) ──
  const ana = await syncAnamnesisFisik(snap, { env, sink, refs: clinicalRefs });

  // ── Fase B2–B5: klinis · obat · diagnostik ──
  const cl = await syncClinical(snap, { env, sink, refs: clinicalRefs });
  const med = await syncMedication(snap, { env, orgId, unit: k.unit, sink, patient: patientRef, encounterIhsId: encounterIhs });
  const diag = await syncDiagnostic(snap, { env, sink, refs: { orgId, patient: patientRef, encounter: { ihsId: encounterIhs } } });
  for (const o of [ana, cl, med, diag]) {
    refs.push(...o.refs);
    failures.push(...o.failures);
    issues.push(...o.issues);
  }

  // ── Fase B5: instruksi diet RI → NutritionOrder intent=order (FG-161; di luar kontrak link) ──
  const gizi = await syncNutrition(k.id, {
    env, sink, refs: { patient: patientRef, encounter: { ihsId: encounterIhs, display: encounterRef.nama } },
  });
  refs.push(...gizi.refs);
  failures.push(...gizi.failures);
  notes.push(...gizi.notes);

  // Diagnosis final yang terkirim (DD, Utama dulu) — dipakai Composition (L26) & Encounter final (L01).
  const dxSent = new Map(cl.refs.filter((r) => r.resourceType === "Condition").map((r) => [r.localId, r.ihsId]));
  const dxTerkirim = dxFinal.filter((d) => dxSent.has(d.id));
  const diagnoses = dxTerkirim
    .map((d, i) => ({ ihsId: dxSent.get(d.id)!, display: `${d.kodeIcd10} ${d.namaDiagnosis}`, rank: i + 1 }));
  const jumlahUtama = dxTerkirim.filter((d) => d.tipe === "Utama").length;

  // ── Fase B6: rencana & pulang (L15 · L22 · L23 · L25) — Goal.addresses merujuk Condition yang terkirim ──
  const conditionByKode = new Map(
    snap.diagnosa
      .filter((d) => !d.deletedAt && dxSent.has(d.id))
      .map((d) => [d.kodeIcd10.trim().toUpperCase(), { ihsId: dxSent.get(d.id)!, display: `${d.kodeIcd10} ${d.namaDiagnosis}` }] as const),
  );
  const ren = await syncRencana(snap, {
    env, sink, unit: k.unit, refs: clinicalRefs, conditionByKode, reason: diagnosaUtamaOf(snap.diagnosa),
  });
  refs.push(...ren.refs);
  failures.push(...ren.failures);
  issues.push(...ren.issues);

  // Referensi resource per section resume (Composition L26) — hanya resource aktif yang terkirim.
  const sections = mergeSectionRefs(ana.sections, cl.sections, med.sections, diag.sections, ren.sections);
  if (chiefComplaint) addSectionRef(sections, "keluhanUtama", "Condition", chiefComplaint.ihsId);
  for (const d of diagnoses) addSectionRef(sections, "diagnosis", "Condition", d.ihsId);

  // ── Fase B6: kondisi saat meninggalkan RS → Condition problem-list-item (L24, D11) ──
  const disposisi = k.disposisiRiwayat[0] ?? null;
  if (target === "finished" && disposisi) {
    const kp = kondisiPulangOf(k.id, disposisi);
    if (kp && !kp.ok) issues.push(kp.issue);
    else if (kp) {
      const ihsId = await submitCondition(
        kondisiPulangLocalId(k.id),
        toFhirKondisiPulang({ kode: kp.kode, lokal: kp.lokal, recordedAt: disposisi.waktuKeluar }, clinicalRefs),
      );
      if (ihsId) addSectionRef(sections, "kondisiPulang", "Condition", ihsId);
    }
  }

  // ── Fase D: resume → Composition ──
  const resume = snap.resume;
  if (resume) {
    const author = (await authorOf(env, resume.authorPegawaiId)) ?? practitioner;
    if (!author) {
      issues.push({
        link: "L26", resourceType: "Composition", localId: k.id, code: "nakes-tanpa-ihs",
        message: "Resume medis ditahan — penulis/DPJP belum terpetakan ke Practitioner",
      });
    } else {
      const r = await sink.submit({
        localType: "Composition",
        localId: k.id, // 1 Composition per kunjungan, revisi resume = PUT
        resource: toFhirComposition(
          {
            kunjunganId: k.id, noKunjungan: k.noKunjungan, unit: k.unit,
            ringkasanKlinis: resume.ringkasanKlinis, signedAt: resume.tteSignedAt, createdAt: resume.createdAt,
          },
          { orgId, patient: patientRef, encounter: encounterRef, author },
          sections,
        ),
      });
      if (r?.ok) refs.push({ resourceType: "Composition", localId: k.id, ihsId: r.ihsId, op: r.op });
      else if (r) failures.push({ resourceType: "Composition", message: r.error.message, retryable: r.error.retryable });
    }
  }

  if (sink.mode === "single" && target === "finished" && !cl.conditionsOk) {
    return done(summarizeFailures(failures, "Diagnosis (Condition) gagal terkirim — Encounter belum di-finish"));
  }

  // ── Fase C: Encounter final (+ diagnosis CC & DD) ──
  if (target === "finished") {
    // Gerbang "blokir finished" (FLOW §4): tanpa CC / diagnosis → tetap in-progress, resource fase B
    // tetap terkirim; dikirim finished pada sinkron berikutnya setelah data dilengkapi.
    const hold = finishedBlockers(k.id, !!chiefComplaint, diagnoses.length, jumlahUtama);
    if (hold.length) {
      issues.push(...hold);
      target = "in-progress";
    }
  }
  const fin = await sendEncounter(target, diagnoses, chiefComplaint, admissionDiagnosis);
  if (!fin?.ok) return done(fail(fin?.ok === false ? fin.error : undefined, "Gagal memperbarui Encounter"));
  refs.unshift({ resourceType: "Encounter", localId: k.id, ihsId: fin.ihsId, op: existing ? fin.op : "create" });

  return done(finish(await sink.flush(), refs, failures, issues, notes));
}

/**
 * Selesaikan job: bundle gagal = semua gagal; id sementara → IHS id; gagal per item → failed.
 * Catatan non-blokir + item ditahan (issues) TIDAK menggagalkan job — disimpan sebagai `notes` di
 * sync_log untuk konsol.
 */
function finish(
  flushed: FlushResult,
  refs: SyncRef[],
  failures: Failure[],
  issues: Issue[],
  catatan: string[],
): JobResult {
  if (!flushed.ok) return fail(flushed.error, "Bundle transaction ditolak SatuSehat");
  const resolved = refs.map((r) => ({ ...r, ihsId: flushed.resolved.get(r.ihsId) ?? r.ihsId }));
  if (failures.length) return summarizeFailures(failures, "Sebagian resource gagal terkirim");
  const notes = [...catatan, ...issues.map((i) => i.message)];
  return { kind: "acked", refs: resolved, ...(notes.length ? { notes } : {}) };
}

/**
 * FG-32 — resolve-first Encounter: sebelum POST Encounter yang belum terpetakan, cari di SatuSehat
 * by identifier `encounter/{orgId}|noKunjungan` (didukung Sandbox, diuji 2026-11-21). Menutup kasus
 * POST sudah diterima tetapi peta tak tersimpan (crash / respons gagal dibaca) — tanpa ini kirim
 * ulang ditolak "Found duplicate resource: Encounter" (RuleNumber 20002). Ketemu → dipetakan dengan
 * hash kosong agar job ini mengirim PUT berisi data terkini. Cari gagal → POST dibatalkan (bukan
 * nekat POST yang berisiko ganda).
 */
async function resolveEncounter(
  env: SatuSehatMode,
  orgId: string,
  k: { id: string; noKunjungan: string },
  audit: Audit,
): Promise<{ ok: true; row: Awaited<ReturnType<typeof resourceMapDal.findByLocal>> } | { ok: false; message: string; retryable: boolean }> {
  const res = await fhirRequest<Bundle>(
    { method: "GET", path: `Encounter?identifier=${encodeURIComponent(`${orgIdentifierSystem("encounter", orgId)}|${k.noKunjungan}`)}` },
    { ...audit, endpoint: "Encounter?identifier={noKunjungan}", resourceType: "Encounter", localType: "Encounter", localId: k.id, kunjunganId: k.id },
  );
  if (!res.ok) {
    return { ok: false, message: `Cek Encounter by identifier gagal — POST dibatalkan agar tidak ganda: ${res.error.message}`, retryable: res.error.retryable };
  }
  const found = (res.value.body?.entry ?? []).flatMap(({ resource: r }) =>
    r?.resourceType === "Encounter" && r.id ? [{ id: r.id, versionId: r.meta?.versionId ?? null }] : []);
  if (found.length > 1) {
    return { ok: false, message: `Ada ${found.length} Encounter ber-identifier ${k.noKunjungan} di SatuSehat — perlu dibereskan manual`, retryable: false };
  }
  if (!found.length) return { ok: true, row: null };
  const row = await resourceMapDal.upsert({
    env, localType: "Encounter", localId: k.id, resourceType: "Encounter",
    ihsId: found[0].id, versionId: found[0].versionId, hash: null, kunjunganId: k.id,
  });
  return { ok: true, row };
}

async function authorOf(env: string, pegawaiId: string | null): Promise<Ref | undefined> {
  if (!pegawaiId) return undefined;
  const [m, names] = await Promise.all([
    resourceMapDal.findByLocal(env, "Practitioner", pegawaiId),
    clinicalSrc.listPegawaiNama([pegawaiId]),
  ]);
  if (!m) return undefined;
  const p = names[0];
  return { ihsId: m.ihsId, nama: p ? [p.gelarDepan, p.namaLengkap, p.gelarBelakang].filter(Boolean).join(" ") : "" };
}

function fail(error: FhirError | undefined, fallback: string): JobResult {
  return { kind: "failed", message: error?.message ?? fallback, retryable: error?.retryable ?? false, error };
}

function summarizeFailures(failures: Failure[], head: string): JobResult {
  const detail = failures.slice(0, 3).map((f) => `${f.resourceType}: ${f.message}`).join(" | ");
  const more = failures.length > 3 ? ` (+${failures.length - 3} lainnya)` : "";
  return { kind: "failed", message: `${head} — ${detail}${more}`, retryable: failures.some((f) => f.retryable) };
}
