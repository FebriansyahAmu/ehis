// Log akses BACA rekam medis (PRD Kepatuhan E5 · FR-5.1 · SECURITY-GAP SG-10).
//
// recordRead — dipanggil route() lewat `after()` (sesudah respons terkirim) untuk:
//   • setiap GET ber-scopeKunjungan (semua rekam medis clinical.*) — otomatis;
//   • rute GET lain yang menampilkan data pasien dan memasang opsi `aksesLog`;
//   • percobaan akses kunjungan di luar unit kerja (outcome "denied"), method apa pun;
//   • baca dan tulis pasien di luar area kerja petugas (outcome "luar_area"), masih diizinkan.
// Gagal mencatat TIDAK menggagalkan pelayanan: error ditulis ke log server untuk dipantau.
//
// list — halaman Jejak Akses (gate audit.akses:read). Membuka log ikut dicatat (jalur "audit").

import { createHmac, randomUUID } from "node:crypto";
import type { Actor } from "@/lib/auth/actor";
import { isAncillaryActor, unitScopeBypassed } from "@/lib/auth/careUnit";
import { Errors } from "@/lib/errors/appError";
import { rsStartOfDay } from "@/lib/time/rsTime";
import * as defaultDal from "@/lib/dal/audit/aksesRekamMedisDal";
import { AWALAN_TULIS } from "@/lib/schemas/audit/aksesRekamMedis";
import type {
  AksesJalur,
  AksesOutcome,
  AksesPegawaiOptionDTO,
  AksesPegawaiQuery,
  AksesRekamMedisDTO,
  AksesRekamMedisListDTO,
  AksesRekamMedisQuery,
  AksesSubjekDTO,
  LuarAreaDTO,
  LuarAreaQuery,
} from "@/lib/schemas/audit/aksesRekamMedis";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";
import { diLuarArea, type KunjunganDiakses } from "@/lib/services/audit/luarArea";

/** Jendela dedup: akses berulang ke subjek yang sama dalam 15 menit = 1 baris. */
export const BUCKET_MS = 15 * 60 * 1000;
const HARI_MS = 24 * 60 * 60 * 1000;

function awalHari(tanggal: string | undefined): Date | undefined {
  if (!tanggal) return undefined;
  const awal = rsStartOfDay(tanggal);
  if (!awal) throw Errors.validation("Rentang tanggal tidak valid");
  return awal;
}

export interface AksesSubject {
  kunjunganId?: string | null;
  patientId?: string | null;
  unit?: string | null;
}

export interface AksesDaftar {
  kunjunganIds: string[];
  domain: string;
}

export interface RecordReadInput extends AksesSubject {
  actor: Actor;
  /** Bagian yang dibuka, mis. "cppt". */
  domain: string;
  outcome: AksesOutcome;
  ip: string | null;
  at?: Date;
}

export interface RecordDaftarInput extends AksesDaftar {
  actor: Actor;
  ip: string | null;
}

type Dal = typeof defaultDal;

export function bucketStart(at: Date): Date {
  return new Date(Math.floor(at.getTime() / BUCKET_MS) * BUCKET_MS);
}

/** Jalur hak yang dipakai actor untuk membuka unit ini. */
export function jalurAkses(actor: Actor, unit: string | null | undefined): AksesJalur {
  if (unit && actor.careUnits.includes(unit)) return "unit";
  if (isAncillaryActor(actor)) return "penunjang";
  if (unitScopeBypassed(actor)) return "global";
  return "unit";
}

/** HMAC IP — korelasi tanpa menyimpan IP mentah. */
export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const key = process.env.AUTH_SECRET ?? "ehis-akses-log";
  return createHmac("sha256", key).update(ip).digest("hex").slice(0, 32);
}

/** IP klien dari header proxy (sama dengan auth login). */
export function clientIp(req: Request): string | null {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    null
  );
}

/** "/api/v1/kunjungan/<id>/cppt/…" → "cppt"; detail kunjungan → "kunjungan". */
export function domainFromPath(pathname: string): string {
  const parts = pathname.replace(/^\/api\/v\d+\//, "").split("/").filter(Boolean);
  if (parts[0] === "kunjungan") return parts[2] ?? "kunjungan";
  return parts[0] ?? "lainnya";
}

function encodeCursor(lastAt: Date, id: string): string {
  return Buffer.from(`${lastAt.toISOString()}|${id}`).toString("base64url");
}

function decodeCursor(raw: string): { lastAt: Date; id: string } {
  const [iso, id] = Buffer.from(raw, "base64url").toString("utf8").split("|");
  const lastAt = new Date(iso ?? "");
  if (!id || Number.isNaN(lastAt.getTime())) throw Errors.validation("Cursor tidak valid");
  return { lastAt, id };
}

function toDto(r: defaultDal.AksesRow): AksesRekamMedisDTO {
  return {
    id: r.id,
    firstAt: r.first_at.toISOString(),
    lastAt: r.last_at.toISOString(),
    hitCount: r.hit_count,
    outcome: r.outcome as AksesOutcome,
    jalur: r.jalur as AksesJalur,
    domains: r.domains,
    unit: r.unit,
    roles: r.roles,
    pegawai: { id: r.pegawai_id, nama: r.pegawai_nama, nip: r.pegawai_nip },
    pasien: { id: r.patient_id, noRm: r.no_rm, nama: r.pasien_nama },
    kunjungan: { id: r.kunjungan_id, noKunjungan: r.no_kunjungan },
  };
}

export interface AksesKunjungan {
  actor: Actor;
  kunjungan: KunjunganDiakses;
  tulis: boolean;
  domain: string;
  ip: string | null;
}

export function makeAksesRekamMedisService(dal: Dal = defaultDal, periksaArea = diLuarArea) {
  async function recordRead(input: RecordReadInput): Promise<void> {
    try {
      let { patientId = null, unit = null } = input;
      const kunjunganId = input.kunjunganId ?? null;
      if (kunjunganId && (!patientId || !unit)) {
        const s = await dal.findKunjunganSubject(kunjunganId);
        patientId = patientId ?? s?.patient_id ?? null;
        unit = unit ?? s?.unit ?? null;
      }
      if (!patientId && !kunjunganId) return; // tak ada subjek pasien → bukan akses RM

      const at = input.at ?? new Date();
      await dal.upsert({
        id: randomUUID(),
        userId: input.actor.userId,
        pegawaiId: input.actor.pegawaiId || null,
        roles: input.actor.roles,
        patientId,
        kunjunganId,
        subjectKey: kunjunganId ?? `p:${patientId}`,
        unit,
        jalur: jalurAkses(input.actor, unit),
        domains: [input.domain],
        outcome: input.outcome,
        ipHash: hashIp(input.ip),
        bucketStart: bucketStart(at),
        at,
      });
    } catch (e) {
      console.error("[akses-rm] gagal mencatat akses:", (e as Error).message);
    }
  }

  async function recordKunjungan({ actor, kunjungan, tulis, domain, ip }: AksesKunjungan): Promise<void> {
    const luar = await periksaArea(actor, kunjungan, tulis ? "tulis" : "baca").catch((e: unknown) => {
      console.error("[akses-rm] gagal memeriksa area rawat:", (e as Error).message);
      return false;
    });
    if (tulis && !luar) return;
    await recordRead({
      actor,
      kunjunganId: kunjungan.id,
      patientId: kunjungan.patientId,
      unit: luar ? kunjungan.areaRawat : kunjungan.unit,
      domain: tulis ? `${AWALAN_TULIS}${domain}` : domain,
      outcome: luar ? "luar_area" : "allowed",
      ip,
    });
  }

  async function luarArea({ hari }: LuarAreaQuery): Promise<LuarAreaDTO[]> {
    const baris = await dal.rekapLuarArea(new Date(Date.now() - hari * HARI_MS), AWALAN_TULIS);
    return baris.map((b) => ({
      pegawaiId: b.pegawai_id,
      nama: b.nama_lengkap,
      nip: b.nip,
      unitKerja: b.unit_kerja,
      area: b.area as AreaRawat,
      kunjungan: b.kunjungan,
      kunjunganDitulis: b.kunjungan_ditulis,
      terakhir: b.terakhir.toISOString(),
    }));
  }

  async function recordDaftar({ actor, kunjunganIds, domain, ip }: RecordDaftarInput): Promise<void> {
    if (kunjunganIds.length === 0) return;
    const at = new Date();
    try {
      await dal.upsertKunjungan(kunjunganIds, {
        userId: actor.userId,
        pegawaiId: actor.pegawaiId || null,
        roles: actor.roles,
        careUnits: actor.careUnits,
        jalurLuarUnit: jalurAkses(actor, null),
        domains: [domain],
        ipHash: hashIp(ip),
        bucketStart: bucketStart(at),
        at,
      });
    } catch (e) {
      console.error("[akses-rm] gagal mencatat akses daftar:", (e as Error).message);
    }
  }

  async function recordAuditView(actor: Actor, patientId: string | null, domain: string, ip: string | null) {
    const at = new Date();
    try {
      await dal.upsert({
        id: randomUUID(),
        userId: actor.userId,
        pegawaiId: actor.pegawaiId || null,
        roles: actor.roles,
        patientId,
        kunjunganId: null,
        subjectKey: `audit:${randomUUID()}`, // tiap pencarian log = baris sendiri
        unit: null,
        jalur: "audit",
        domains: [domain],
        outcome: "allowed",
        ipHash: hashIp(ip),
        bucketStart: bucketStart(at),
        at,
      });
    } catch (e) {
      console.error("[akses-rm] gagal mencatat pembukaan log:", (e as Error).message);
    }
  }

  async function list(q: AksesRekamMedisQuery, actor: Actor, ip: string | null): Promise<AksesRekamMedisListDTO> {
    let subjek: AksesSubjekDTO;
    if (q.noRm) {
      const p = await dal.findPasienByNoRm(q.noRm);
      if (!p) throw Errors.notFound("Pasien dengan No. RM tersebut tidak ditemukan");
      subjek = { jenis: "pasien", id: p.id, noRm: p.no_rm, nama: p.nama };
    } else {
      const pg = await dal.findPegawai(q.pegawaiId!);
      if (!pg) throw Errors.notFound("Pegawai tidak ditemukan");
      subjek = { jenis: "pegawai", id: pg.id, nama: pg.nama_lengkap, nip: pg.nip };
    }

    const dari = awalHari(q.dari);
    const hariTerakhir = awalHari(q.sampai);
    const sampai = hariTerakhir && new Date(hariTerakhir.getTime() + HARI_MS);
    if (dari && sampai && dari >= sampai) throw Errors.validation("Rentang tanggal tidak valid");

    const rows = await dal.list({
      patientId: subjek.jenis === "pasien" ? subjek.id : undefined,
      pegawaiId: subjek.jenis === "pegawai" ? subjek.id : undefined,
      dari,
      sampai,
      cursor: q.cursor ? decodeCursor(q.cursor) : undefined,
      limit: q.limit,
    });

    // Membuka log = akses terhadap data akses pasien → dicatat (halaman pertama saja).
    if (!q.cursor) {
      await recordAuditView(
        actor,
        subjek.jenis === "pasien" ? subjek.id : null,
        subjek.jenis === "pasien" ? "jejak-akses:pasien" : "jejak-akses:pegawai",
        ip,
      );
    }

    const hasMore = rows.length > q.limit;
    const page = hasMore ? rows.slice(0, q.limit) : rows;
    const last = page[page.length - 1];
    return {
      subjek,
      items: page.map(toDto),
      nextCursor: hasMore && last ? encodeCursor(last.last_at, last.id) : null,
    };
  }

  async function searchPegawai(q: AksesPegawaiQuery): Promise<AksesPegawaiOptionDTO[]> {
    const rows = await dal.searchPegawai(q.q);
    return rows.map((r) => ({ id: r.id, nama: r.nama_lengkap, nip: r.nip }));
  }

  return { recordRead, recordKunjungan, recordDaftar, list, luarArea, searchPegawai };
}

export const aksesRekamMedisService = makeAksesRekamMedisService();
