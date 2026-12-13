// giziNutrisiService — tab Gizi & Nutrisi Rawat Inap.
//
// Aturan:
//  - Instruksi diet hanya oleh Dokter (DPJP/dokter jaga) atau tenaga gizi (role Ahli Gizi/Dietisien/
//    Nutrisionis) — selaras pedoman PGRS: order diet awal DPJP, penyesuaian oleh dietisien.
//    Satu instruksi berlaku per kunjungan: instruksi baru menutup yang lama dalam transaksi yang sama
//    (dijaga juga oleh partial unique index DB). Isi instruksi tak pernah diubah; koreksi = baru.
//  - Asuhan gizi (ADIME) hanya oleh tenaga gizi atau Dokter; Perawat tidak (kompetensi PAGT).
//  - Asupan makan dicatat siapa pun yang berizin rekam medis (umumnya perawat), terbaru per slot.
//  - Nama & profesi pencatat selalu dari akun login (bukan isian klien).
// RBAC di route (clinical.rekammedis); ABAC careUnit di route() choke-point.

import * as defaultDal from "@/lib/dal/gizi/giziNutrisiDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction } from "@/lib/db/prisma";
import { resolveActorNama } from "@/lib/services/actorName";
import { parseClientDateTime, rsDayKey } from "@/lib/time/rsTime";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import { DIET_BY_KEY, hitungImt, nilaiGlim, ROLE_GIZI, ZAT_GIZI, bolehMenulisGizi } from "@/lib/gizi/katalogGizi";
import type { InstruksiEntity, AsuhanEntity, AsupanEntity } from "@/lib/dal/gizi/giziNutrisiDal";
import {
  InstruksiDietInput, AsuhanGiziInput, AsupanInput,
  type HentikanInput, type AsupanSlotQuery,
  type InstruksiDietDTO, type AsuhanGiziDTO, type AsupanDTO, type GiziNutrisiDTO, type StatusInstruksi,
} from "@/lib/schemas/gizi/giziNutrisi";

type Dal = typeof defaultDal;

const LIMA_MENIT = 5 * 60_000;

function profesiAktor(actor: Actor): string {
  if (actor.roles.some((r) => (ROLE_GIZI as readonly string[]).includes(r))) return "Dietisien";
  if (actor.roles.includes("Dokter")) return "Dokter";
  if (actor.roles.includes("Perawat")) return "Perawat";
  return actor.isSuperuser ? "Admin" : (actor.roles[0] ?? "—");
}

const bolehInstruksi = (actor: Actor): boolean => bolehMenulisGizi(actor.roles, actor.isSuperuser);

function parseWaktu(raw: string | undefined, label: string): Date {
  const now = new Date();
  if (!raw) return now;
  const d = parseClientDateTime(raw);
  if (!d) throw Errors.validation(`${label} tidak valid`);
  if (d.getTime() > now.getTime() + LIMA_MENIT) throw Errors.validation(`${label} tidak boleh di masa depan`);
  return d;
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const arr = <T extends string>(v: unknown): T[] => (Array.isArray(v) ? v.filter((x): x is T => typeof x === "string") : []);

function statusInstruksi(e: InstruksiEntity): StatusInstruksi {
  if (!e.berakhirAt) return "aktif";
  return e.statusAkhir === "dihentikan" ? "dihentikan" : "diganti";
}

function toInstruksiDTO(e: InstruksiEntity): InstruksiDietDTO {
  const t = (e.target ?? {}) as Record<string, unknown>;
  const target: InstruksiDietDTO["target"] = {};
  for (const g of ZAT_GIZI) { const n = num(t[g.key]); if (n !== null) target[g.key] = n; }
  return {
    id: e.id,
    waktuMulai: e.waktuMulai.toISOString(),
    puasa: e.puasa,
    alasanPuasa: e.alasanPuasa,
    jenisDiet: e.jenisDiet.filter((k) => DIET_BY_KEY[k]),
    jenisDietLain: e.jenisDietLain,
    bentuk: (e.bentuk as InstruksiDietDTO["bentuk"]) ?? null,
    rute: (e.rute as InstruksiDietDTO["rute"]) ?? "oral",
    enteral: (e.enteral as unknown as InstruksiDietDTO["enteral"]) ?? null,
    frekuensiUtama: e.frekuensiUtama,
    frekuensiSelingan: e.frekuensiSelingan,
    target,
    pantangan: e.pantangan,
    instruksi: e.instruksi,
    pemberi: e.pemberi,
    pemberiProfesi: e.pemberiProfesi,
    status: statusInstruksi(e),
    berakhirAt: e.berakhirAt?.toISOString() ?? null,
    alasanHenti: e.alasanHenti,
    dihentikanOleh: e.dihentikanOleh,
    createdAt: e.createdAt.toISOString(),
  };
}

function toAsuhanDTO(e: AsuhanEntity): AsuhanGiziDTO {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const bb = num(d.bb), tb = num(d.tb);
  const diag = Array.isArray(d.diagnosis) ? (d.diagnosis as Record<string, unknown>[]) : [];
  return {
    id: e.id,
    waktu: e.waktu.toISOString(),
    bb, tb, imt: hitungImt(bb, tb),
    lla: num(d.lla), bbBiasa: num(d.bbBiasa),
    biokimia: str(d.biokimia), klinis: str(d.klinis), riwayatGizi: str(d.riwayatGizi), riwayatPersonal: str(d.riwayatPersonal),
    glimFenotip: arr(d.glimFenotip), glimEtiologi: arr(d.glimEtiologi),
    malnutrisi: e.malnutrisi,
    keparahan: e.keparahan === "sedang" || e.keparahan === "berat" ? e.keparahan : null,
    kebutuhanEnergi: num(d.kebutuhanEnergi), kebutuhanProtein: num(d.kebutuhanProtein), kebutuhanCairan: num(d.kebutuhanCairan),
    diagnosis: diag.map((x) => ({ kode: str(x.kode), masalah: str(x.masalah) ?? "", etiologi: str(x.etiologi) ?? "", tanda: str(x.tanda) ?? "" })),
    tujuan: str(d.tujuan), rencana: str(d.rencana),
    edukasi: d.edukasi === true, konseling: d.konseling === true,
    indikatorMonev: str(d.indikatorMonev), evaluasiTanggal: str(d.evaluasiTanggal),
    petugas: e.petugas, petugasProfesi: e.petugasProfesi,
    createdAt: e.createdAt.toISOString(),
  };
}

function toAsupanDTO(e: AsupanEntity): AsupanDTO {
  return {
    id: e.id,
    tanggal: e.tanggal,
    waktu: e.waktuMakan as AsupanDTO["waktu"],
    persen: e.persen,
    alasan: e.alasan as AsupanDTO["alasan"],
    catatan: e.catatan,
    pencatat: e.pencatat,
    createdAt: e.createdAt.toISOString(),
  };
}

const isP2002 = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && (e as { code: unknown }).code === "P2002";

export function makeGiziNutrisiService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function get(kunjunganId: string, _actor: Actor): Promise<GiziNutrisiDTO> {
    await assertKunjungan(kunjunganId);
    const [instruksi, asuhan, asupan] = await Promise.all([
      dal.listInstruksi(kunjunganId), dal.listAsuhan(kunjunganId), dal.listAsupanTerbaru(kunjunganId),
    ]);
    return { instruksi: instruksi.map(toInstruksiDTO), asuhan: asuhan.map(toAsuhanDTO), asupan: asupan.map(toAsupanDTO) };
  }

  async function buatInstruksi(kunjunganId: string, raw: InstruksiDietInput, actor: Actor): Promise<InstruksiDietDTO> {
    if (!bolehInstruksi(actor)) throw Errors.forbidden("Instruksi diet hanya oleh dokter atau tenaga gizi");
    await assertKunjungan(kunjunganId);
    const v = InstruksiDietInput.parse(raw);
    const waktuMulai = parseWaktu(v.waktuMulai, "Waktu mulai");
    const [pemberi, pemberiProfesi] = [await resolveActorNama(actor), profesiAktor(actor)];
    const puasa = v.puasa;
    const target = Object.fromEntries(Object.entries(v.target).filter(([, n]) => typeof n === "number"));
    try {
      const row = await transaction(async (tx) => {
        await dal.tutupAktif(kunjunganId, waktuMulai, tx);
        return dal.createInstruksi({
          kunjunganId, waktuMulai, puasa,
          alasanPuasa: puasa ? v.alasanPuasa ?? null : null,
          jenisDiet: puasa ? [] : [...new Set(v.jenisDiet)],
          jenisDietLain: puasa ? null : v.jenisDietLain ?? null,
          bentuk: puasa || v.rute === "enteral" ? null : v.bentuk ?? null,
          rute: puasa ? "oral" : v.rute,
          enteral: !puasa && v.rute !== "oral" && v.enteral ? { ...v.enteral } : null,
          frekuensiUtama: puasa ? 0 : v.frekuensiUtama,
          frekuensiSelingan: puasa ? 0 : v.frekuensiSelingan,
          target: puasa ? {} : target,
          pantangan: v.pantangan ?? null,
          instruksi: v.instruksi ?? null,
          pemberi, pemberiProfesi,
          authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId,
        }, tx);
      });
      return toInstruksiDTO(row);
    } catch (e) {
      if (isP2002(e)) throw Errors.conflict("Instruksi diet baru saja diubah pengguna lain, muat ulang");
      throw e;
    }
  }

  async function hentikanInstruksi(kunjunganId: string, itemId: string, input: HentikanInput, actor: Actor): Promise<InstruksiDietDTO> {
    if (!bolehInstruksi(actor)) throw Errors.forbidden("Menghentikan instruksi diet hanya oleh dokter atau tenaga gizi");
    await assertKunjungan(kunjunganId);
    const item = await dal.findInstruksi(itemId);
    if (!item || item.kunjunganId !== kunjunganId) throw Errors.notFound("Instruksi diet tidak ditemukan");
    const n = await dal.hentikan(itemId, { waktu: new Date(), alasan: input.alasan.trim(), oleh: await resolveActorNama(actor) });
    if (n === 0) throw Errors.forbiddenState("Instruksi ini sudah tidak berlaku");
    const segar = await dal.findInstruksi(itemId);
    if (!segar) throw Errors.notFound("Instruksi diet tidak ditemukan");
    return toInstruksiDTO(segar);
  }

  async function tambahAsuhan(kunjunganId: string, raw: AsuhanGiziInput, actor: Actor): Promise<AsuhanGiziDTO> {
    if (!bolehInstruksi(actor)) throw Errors.forbidden("Asuhan gizi diisi oleh tenaga gizi atau dokter");
    await assertKunjungan(kunjunganId);
    const v = AsuhanGiziInput.parse(raw);
    const waktu = parseWaktu(v.waktu, "Waktu asuhan");
    const glim = nilaiGlim(v.glimFenotip, v.glimEtiologi);
    const isi: Record<string, unknown> = { ...v };
    delete isi.waktu;
    delete isi.keparahan;
    const row = await dal.createAsuhan({
      kunjunganId, waktu,
      data: JSON.parse(JSON.stringify(isi)),
      malnutrisi: glim.malnutrisi,
      keparahan: glim.malnutrisi ? v.keparahan ?? null : null,
      petugas: await resolveActorNama(actor),
      petugasProfesi: profesiAktor(actor),
      authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId,
    });
    return toAsuhanDTO(row);
  }

  async function catatAsupan(kunjunganId: string, raw: AsupanInput, actor: Actor): Promise<AsupanDTO> {
    await assertKunjungan(kunjunganId);
    const v = AsupanInput.parse(raw);
    if (v.tanggal > rsDayKey(new Date())) throw Errors.validation("Tanggal asupan tidak boleh di masa depan");
    const row = await dal.createAsupan({
      kunjunganId, tanggal: v.tanggal, waktuMakan: v.waktu, persen: v.persen,
      alasan: v.persen === 100 ? [] : [...new Set(v.alasan)],
      catatan: v.catatan ?? null,
      pencatat: await resolveActorNama(actor),
      authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId,
    });
    return toAsupanDTO(row);
  }

  async function hapusAsupan(kunjunganId: string, q: AsupanSlotQuery, _actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    const n = await dal.hapusSlot(kunjunganId, q.tanggal, q.waktu);
    if (n === 0) throw Errors.notFound("Catatan asupan tidak ditemukan");
  }

  return { get, buatInstruksi, hentikanInstruksi, tambahAsuhan, catatAsupan, hapusAsupan };
}

export const giziNutrisiService = makeGiziNutrisiService();
