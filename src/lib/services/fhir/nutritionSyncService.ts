// FG-161 — Instruksi diet rawat inap (`medicalrecord.gizi_instruksi`) → NutritionOrder SatuSehat.
// Dipanggil dari encounterSyncService fase B (sesudah Encounter ada), sama seperti resource klinis lain.
// Di luar kontrak link docs/fhir-mapping (L01–L27): orderer kosong BUKAN item ditahan (`Issue`) — diet
// tetap terkirim, cukup dicatat sebagai `notes` untuk konsol.
// - Semua instruksi dikirim (riwayat): berlaku = active, diganti = completed, dihentikan = revoked.
//   Isi instruksi tak pernah diubah; perubahan status = PUT (hash berubah) lewat ResourceSink.
// - Pemberi (orderer) hanya dicantumkan bila pegawainya sudah terpetakan ke Practitioner (FH1).

import "server-only";
import type { SatuSehatMode } from "@/lib/fhir/fhirShared";
import { toFhirNutritionOrder, type LocalInstruksiDiet, type NutritionRefs } from "@/lib/fhir/adapters/nutrition";
import * as resourceMapDal from "@/lib/dal/fhir/resourceMapDal";
import * as src from "@/lib/dal/fhir/clinicalSourceDal";
import * as giziDal from "@/lib/dal/gizi/giziNutrisiDal";
import type { ClinicalSyncOutcome } from "./clinicalSyncService";
import type { ResourceSink } from "./resourceSink";

type Ref = { ihsId: string; nama: string };

export interface NutritionSyncOutcome extends Pick<ClinicalSyncOutcome, "refs" | "failures"> {
  /** Catatan non-blokir (instruksi dikirim tanpa orderer). */
  notes: string[];
}

export async function syncNutrition(
  kunjunganId: string,
  ctx: { env: SatuSehatMode; refs: NutritionRefs; sink: ResourceSink },
): Promise<NutritionSyncOutcome> {
  const out: NutritionSyncOutcome = { refs: [], failures: [], notes: [] };
  const rows = await giziDal.listInstruksi(kunjunganId);
  if (!rows.length) return out;

  const pegawaiIds = [...new Set(rows.map((r) => r.authorPegawaiId).filter((x): x is string => !!x))];
  const [pracMaps, names] = await Promise.all([
    resourceMapDal.findManyByLocal(ctx.env, "Practitioner", pegawaiIds),
    src.listPegawaiNama(pegawaiIds),
  ]);
  const nameOf = new Map(names.map((p) => [p.id, [p.gelarDepan, p.namaLengkap, p.gelarBelakang].filter(Boolean).join(" ")]));
  const prac = new Map<string, Ref>(pracMaps.map((m) => [m.localId, { ihsId: m.ihsId, nama: nameOf.get(m.localId) ?? "" }]));

  // Lama → baru: instruksi pengganti terkirim sesudah yang digantikannya.
  for (const row of [...rows].reverse()) {
    const local: LocalInstruksiDiet = {
      id: row.id,
      waktuMulai: row.waktuMulai,
      puasa: row.puasa,
      alasanPuasa: row.alasanPuasa,
      jenisDiet: row.jenisDiet,
      jenisDietLain: row.jenisDietLain,
      bentuk: row.bentuk,
      rute: row.rute,
      enteral: (row.enteral ?? null) as LocalInstruksiDiet["enteral"],
      frekuensiUtama: row.frekuensiUtama,
      frekuensiSelingan: row.frekuensiSelingan,
      target: (row.target ?? {}) as LocalInstruksiDiet["target"],
      pantangan: row.pantangan,
      instruksi: row.instruksi,
      statusAkhir: row.statusAkhir,
      berakhirAt: row.berakhirAt,
    };
    const orderer = row.authorPegawaiId ? prac.get(row.authorPegawaiId) : undefined;
    if (!orderer) out.notes.push(`Instruksi diet ${row.pemberi ? `oleh ${row.pemberi} ` : ""}dikirim tanpa orderer — pemberi belum terpetakan ke Practitioner`);

    const r = await ctx.sink.submit({
      localType: "NutritionOrder",
      localId: row.id,
      resource: toFhirNutritionOrder(local, ctx.refs, orderer),
    });
    if (!r) continue;
    if (r.ok) out.refs.push({ resourceType: "NutritionOrder", localId: row.id, ihsId: r.ihsId, op: r.op });
    else out.failures.push({ resourceType: "NutritionOrder", localId: row.id, message: r.error.message, retryable: r.error.retryable });
  }
  return out;
}
