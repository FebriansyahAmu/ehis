// triaseService — domain Triase (rekam medis IGD). Tak import prisma langsung
// (pakai `transaction` + DAL). Append-only: `save` menulis baris baru + sinkron
// cache `kunjungan.triaseLevel` dalam SATU transaksi. `getLatest` = read berdiri sendiri.
//
// PRA-PENDAFTARAN: `savePra` menyimpan triase TANPA kunjungan (pasien master / nama saja) →
// loket menautkan baris itu saat Daftar Kunjungan IGD (`tautkanKeKunjungan`, dipanggil di tx
// pendaftaran) — stamp sekali, kunjungan.triaseLevel ikut level triase.
//
// Author diambil dari actor (server-side), nama perawat tetap disimpan utk tampilan.
// RBAC `clinical.igd` di Route; ABAC unit-scope menyusul (TODO-CLINICAL §keputusan 4).

import { transaction } from "@/lib/db/prisma";
import * as defaultDal from "@/lib/dal/triaseDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as patientDal from "@/lib/dal/patientDal";
import { rentangBentrok } from "@/lib/services/kunjungan/jadwalKunjungan";
import { patientService } from "@/lib/services/patientService";
import { systemClock, type Clock } from "@/lib/core/clock";
import { parseClientDateTime, rsEndOfDay, rsStartOfDay } from "@/lib/time/rsTime";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import {
  triaseLevelToInt,
  type CariPasienTriaseQuery,
  type PasienTriaseDTO,
  type TriaseInput,
  type TriaseDTO,
  type TriaseLevel,
  type TriasePraDTO,
  type TriasePraInput,
  type TriasePraQuery,
} from "@/lib/schemas/triase";
import type { CreateTriaseData, TriaseEntity } from "@/lib/dal/triaseDal";

type Dal = typeof defaultDal;
type NonNullEntity = NonNullable<TriaseEntity>;

/** datetime-local ("YYYY-MM-DDTHH:mm" = jam dinding RS) atau ISO ber-offset → instan nyata. */
function parseWaktu(raw: string | undefined, now: Date): Date {
  if (!raw) return now;
  const d = parseClientDateTime(raw);
  if (!d) throw Errors.validation("Waktu triase tidak valid");
  return d;
}

function toDTO(t: NonNullEntity): TriaseDTO {
  return {
    id: t.id,
    kunjunganId: t.kunjunganId,
    pasienId: t.pasienId,
    namaPasien: t.namaPasien,
    ditautkanAt: t.ditautkanAt?.toISOString() ?? null,
    caraMasuk: t.caraMasuk,
    kondisiTiba: t.kondisiTiba,
    keluhanUtama: t.keluhanUtama,
    onset: t.onset,
    lokasiKeluhan: t.lokasiKeluhan,
    kualitasKeluhan: t.kualitasKeluhan,
    skalaBerat: t.skalaBerat,
    faktorPemberat: t.faktorPemberat,
    faktorPeringan: t.faktorPeringan,
    gejalaPenyerta: t.gejalaPenyerta,
    riwayatSerupa: t.riwayatSerupa,
    airwayStatus: t.airwayStatus,
    suaraNapasAbnormal: t.suaraNapasAbnormal,
    breathingQuality: t.breathingQuality,
    pergerakanDada: t.pergerakanDada,
    ototBantu: t.ototBantu,
    sianosis: t.sianosis,
    nadiTeraba: t.nadiTeraba,
    kualitasNadi: t.kualitasNadi,
    crt: t.crt,
    kondisiKulit: t.kondisiKulit,
    perdarahan: t.perdarahan,
    avpu: t.avpu,
    pupil: t.pupil,
    refleksCahaya: t.refleksCahaya,
    traumaLuka: t.traumaLuka,
    lokasiLuka: t.lokasiLuka,
    suhuKulit: t.suhuKulit,
    diagnosisSementara: t.diagnosisSementara,
    tindakanTriase: t.tindakanTriase,
    triageLevel: t.triageLevel as TriaseLevel,
    perawatTriase: t.perawatTriase,
    waktuTriase: t.waktuTriase.toISOString(),
    protocolId: t.protocolId,
    protocolKode: t.protocolKode,
    protocolNama: t.protocolNama,
    selectedCriteria: t.selectedCriteria.map((c) => ({
      id: c.id,
      parameterKode: c.parameterKode,
      parameterLabel: c.parameterLabel,
      levelKode: c.levelKode,
      levelLabel: c.levelLabel,
      nilai: c.nilai,
      sourceCriteriaId: c.sourceCriteriaId,
      urutan: c.urutan,
    })),
    authorUserId: t.authorUserId,
    createdAt: t.createdAt.toISOString(),
  };
}

/** Isian baris triase dari input (tanpa subjek) — dipakai triase kunjungan & pra-pendaftaran. */
function isianDari(input: TriaseInput, actor: Actor, waktuTriase: Date): Omit<CreateTriaseData, "kunjunganId"> {
  return {
    caraMasuk: input.caraMasuk,
    kondisiTiba: input.kondisiTiba,
    keluhanUtama: input.keluhanUtama,
    onset: input.onset,
    lokasiKeluhan: input.lokasiKeluhan ?? null,
    kualitasKeluhan: input.kualitasKeluhan ?? null,
    skalaBerat: input.skalaBerat ?? null,
    faktorPemberat: input.faktorPemberat ?? null,
    faktorPeringan: input.faktorPeringan ?? null,
    gejalaPenyerta: input.gejalaPenyerta,
    riwayatSerupa: input.riwayatSerupa ?? null,
    airwayStatus: input.airwayStatus,
    suaraNapasAbnormal: input.suaraNapasAbnormal,
    breathingQuality: input.breathingQuality,
    pergerakanDada: input.pergerakanDada ?? null,
    ototBantu: input.ototBantu ?? null,
    sianosis: input.sianosis ?? null,
    nadiTeraba: input.nadiTeraba,
    kualitasNadi: input.kualitasNadi ?? null,
    crt: input.crt ?? null,
    kondisiKulit: input.kondisiKulit ?? null,
    perdarahan: input.perdarahan ?? null,
    avpu: input.avpu,
    pupil: input.pupil ?? null,
    refleksCahaya: input.refleksCahaya ?? null,
    traumaLuka: input.traumaLuka ?? null,
    lokasiLuka: input.lokasiLuka ?? null,
    suhuKulit: input.suhuKulit ?? null,
    diagnosisSementara: input.diagnosisSementara ?? null,
    tindakanTriase: input.tindakanTriase,
    triageLevel: input.triageLevel,
    perawatTriase: input.perawatTriase,
    waktuTriase,
    authorUserId: actor.userId,
    authorPegawaiId: actor.pegawaiId,
    protocolId: input.protocolId ?? null,
    protocolKode: input.protocolKode ?? null,
    protocolNama: input.protocolNama ?? null,
    // Snapshot kriteria terpilih; urutan = posisi kirim (urut baris matrix).
    selectedCriteria: input.selectedCriteria.map((c, i) => ({
      parameterKode: c.parameterKode,
      parameterLabel: c.parameterLabel,
      levelKode: c.levelKode,
      levelLabel: c.levelLabel,
      nilai: c.nilai,
      sourceCriteriaId: c.sourceCriteriaId ?? null,
      urutan: i,
    })),
  };
}

export function makeTriaseService(deps: { clock?: Clock; dal?: Dal } = {}) {
  const clock = deps.clock ?? systemClock;
  const dal = deps.dal ?? defaultDal;

  /** Validasi kunjungan ada, belum dihapus, dan unit = IGD. */
  async function assertKunjunganIGD(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    if (k.unit !== "IGD") throw Errors.validation("Triase hanya untuk kunjungan IGD");
    return k;
  }

  /** Simpan pengkajian triase (append baris baru) + sinkron cache triaseLevel. */
  async function save(kunjunganId: string, input: TriaseInput, actor: Actor): Promise<TriaseDTO> {
    await assertKunjunganIGD(kunjunganId);
    const waktuTriase = parseWaktu(input.waktuTriase, clock.now());

    const created = await transaction(async (tx) => {
      const row = await dal.create({ kunjunganId, ...isianDari(input, actor, waktuTriase) }, tx);
      // Sinkron cache di spine (board IGD langsung tak "Belum Triase").
      await kunjunganDal.setTriaseLevel(kunjunganId, triaseLevelToInt(input.triageLevel), tx);
      return row;
    });

    return toDTO(created);
  }

  /** Pengkajian triase terbaru kunjungan (null bila belum ada). */
  async function getLatest(kunjunganId: string): Promise<TriaseDTO | null> {
    await assertKunjunganIGD(kunjunganId);
    const row = await dal.latestByKunjungan(kunjunganId);
    return row ? toDTO(row) : null;
  }

  // ── Pra-pendaftaran ────────────────────────────────────────────────────────

  /** Triase sebelum pendaftaran: subjek = pasien master (bukan pasien IGD aktif) atau nama saja. */
  async function savePra(input: TriasePraInput, actor: Actor): Promise<TriaseDTO> {
    const now = clock.now();
    const waktuTriase = parseWaktu(input.waktuTriase, now);
    if (waktuTriase.getTime() > now.getTime() + 5 * 60_000) {
      throw Errors.validation("Waktu triase tidak boleh di masa depan");
    }

    let pasienId: string | null = null;
    let namaPasien = input.namaPasien ?? null;
    if (input.pasienId) {
      const p = await patientDal.findById(input.pasienId);
      if (!p) throw Errors.notFound("Pasien tidak ditemukan");
      const aktif = await kunjunganDal.findActiveByPatient(p.id, rentangBentrok("IGD", now, now));
      if (aktif?.unit === "IGD") {
        throw Errors.conflict(
          `Pasien sudah terdaftar di IGD (${aktif.noKunjungan}) — lakukan triase dari kartunya di daftar IGD.`,
        );
      }
      pasienId = p.id;
      namaPasien = p.nama;
    }
    if (!namaPasien) throw Errors.validation("Nama lengkap pasien wajib diisi");

    const row = await dal.create({ kunjunganId: null, pasienId, namaPasien, ...isianDari(input, actor, waktuTriase) });
    return toDTO(row);
  }

  /** Triase belum tertaut pada satu hari RS; pasien yang disorot (pasienId) di urutan teratas. */
  async function listBelumTertaut(q: TriasePraQuery): Promise<TriasePraDTO[]> {
    const dari = rsStartOfDay(q.tanggal);
    const sampai = rsEndOfDay(q.tanggal);
    if (!dari || !sampai) throw Errors.validation("Tanggal tidak valid");
    const rows = await dal.listBelumTertaut(dari, sampai);
    const ids = [...new Set(rows.map((r) => r.pasienId).filter((x): x is string => !!x))];
    const pasien = new Map((await patientDal.noRmByIds(ids)).map((p) => [p.id, p]));
    const items: TriasePraDTO[] = rows.map((r) => {
      const p = r.pasienId ? pasien.get(r.pasienId) : undefined;
      return {
        id: r.id,
        pasienId: r.pasienId,
        namaPasien: p?.nama ?? r.namaPasien ?? "Tanpa nama",
        noRM: p?.noRm ?? null,
        triageLevel: r.triageLevel as TriaseLevel,
        keluhanUtama: r.keluhanUtama,
        kondisiTiba: r.kondisiTiba,
        caraMasuk: r.caraMasuk,
        perawatTriase: r.perawatTriase,
        waktuTriase: r.waktuTriase.toISOString(),
      };
    });
    if (!q.pasienId) return items;
    const milik = (t: TriasePraDTO) => (t.pasienId === q.pasienId ? 0 : 1);
    return [...items].sort((a, b) => milik(a) - milik(b));
  }

  /**
   * Tautkan triase pra-pendaftaran ke kunjungan IGD yang baru dibuat (DALAM tx pendaftaran).
   * Stamp sekali; triase milik pasien lain / sudah tertaut → CONFLICT (pendaftaran batal).
   */
  async function tautkanKeKunjungan(
    args: { triaseId: string; kunjunganId: string; patientId: string; actor: Actor },
    tx: Tx,
  ): Promise<TriaseLevel> {
    const t = await dal.findById(args.triaseId, tx);
    if (!t) throw Errors.notFound("Triase yang dipilih tidak ditemukan");
    if (t.kunjunganId) throw Errors.conflict("Triase yang dipilih sudah ditautkan ke kunjungan lain — pilih ulang.");
    if (t.pasienId && t.pasienId !== args.patientId) {
      throw Errors.conflict("Triase yang dipilih milik pasien lain — pilih ulang.");
    }
    const n = await dal.tautkan(
      { id: t.id, kunjunganId: args.kunjunganId, pasienId: args.patientId, oleh: args.actor.userId, at: clock.now() },
      tx,
    );
    if (n === 0) throw Errors.conflict("Triase yang dipilih baru saja ditautkan petugas lain — pilih ulang.");
    const level = t.triageLevel as TriaseLevel;
    await kunjunganDal.setTriaseLevel(args.kunjunganId, triaseLevelToInt(level), tx);
    return level;
  }

  /** Cari pasien master dari dialog triase (nama mengandung · No. RM / NIK persis), maks 8. */
  async function cariPasien(q: CariPasienTriaseQuery): Promise<PasienTriaseDTO[]> {
    const { items } = await patientService.searchPatient({ q: q.q, limit: 8, urut: "terbaru", ringkas: "1" });
    return items.map((p) => {
      const t = p.kunjungan?.terakhir;
      const aktif = (p.kunjungan?.aktif ?? 0) > 0 && t && ["Registered", "Queued", "InService"].includes(t.status);
      return {
        id: p.id,
        noRM: p.noRm,
        nama: p.nama,
        gender: p.gender,
        umur: p.umur,
        kunjunganAktif: aktif && t ? { id: t.id, unit: t.unit } : null,
      };
    });
  }

  return { save, getLatest, savePra, listBelumTertaut, tautkanKeKunjungan, cariPasien };
}

export const triaseService = makeTriaseService();
