// ventilasiService — tab Ventilator (log pemakaian ventilator per kunjungan, IGD/RI/ICU; EG-10).
// state · mulai · selesai (sekali) · koreksi (ber-versi, alasan wajib) · hapus lunak (alasan wajib).
// Aturan waktu (jam dinding RS → instan, parseClientDateTime):
//   - tidak di masa depan (toleransi 5 menit jam perangkat),
//   - mulai ≥ awal kunjungan − 24 jam (intubasi di IGD sebelum admisi boleh dicatat di RI),
//   - selesai > mulai, episode satu kunjungan tidak boleh tumpang-tindih, paling banyak satu berjalan.
// Mulai hanya untuk kunjungan yang sedang dilayani; kunci rekam medis ditegakkan route() (clinical.*).
// RBAC di Route: clinical.keperawatan. Jam per episode dipakai E-Klaim (lib/services/ventilasi).

import * as defaultDal from "@/lib/dal/ventilasi/ventilasiDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { idSerangkai, type SumberRawat } from "@/lib/services/kunjungan/idSerangkai";
import { akhirRawatKunjungan, sedangDirawat } from "@/lib/services/kunjungan/menungguAdmisi";
import { Errors } from "@/lib/errors/appError";
import { parseClientDateTime } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { VentilasiEntity } from "@/lib/dal/ventilasi/ventilasiDal";
import type {
  CaraSelesai,
  HapusVentilasiInput,
  JalanNapas,
  JenisVentilasi,
  KoreksiVentilasiInput,
  MulaiVentilasiInput,
  SelesaiVentilasiInput,
  VentilasiDTO,
  VentilasiStateDTO,
} from "@/lib/schemas/ventilasi/ventilasi";

type Dal = typeof defaultDal;

const TOLERANSI_MASA_DEPAN_MS = 5 * 60_000;
const SEBELUM_KUNJUNGAN_MS = 24 * 3_600_000;

const isP2002 = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && (e as { code: unknown }).code === "P2002";

function toDTO(e: VentilasiEntity, kunjunganId = e.kunjunganId): VentilasiDTO {
  return {
    id: e.id,
    dariIgd: e.kunjunganId !== kunjunganId,
    jenis: e.jenis as JenisVentilasi,
    jalanNapas: e.jalanNapas as JalanNapas,
    mulaiAt: e.mulaiAt.toISOString(),
    selesaiAt: e.selesaiAt?.toISOString() ?? null,
    caraSelesai: (e.caraSelesai as CaraSelesai | null) ?? null,
    catatan: e.catatan,
    mulaiOleh: e.mulaiOleh,
    selesaiOleh: e.selesaiOleh,
    koreksi: e.koreksiAt && e.koreksiOleh ? { oleh: e.koreksiOleh, alasan: e.koreksiAlasan ?? "", at: e.koreksiAt.toISOString() } : null,
    version: e.version,
  };
}

function jam(raw: string, label: string): Date {
  const d = parseClientDateTime(raw);
  if (!d) throw Errors.validation(`${label} tidak valid`, { field: label });
  if (d.getTime() > Date.now() + TOLERANSI_MASA_DEPAN_MS) throw Errors.validation(`${label} tidak boleh di masa depan`);
  return d;
}

const tumpang = (a: { mulai: Date; selesai: Date | null }, b: { mulai: Date; selesai: Date | null }) =>
  a.mulai.getTime() < (b.selesai?.getTime() ?? Infinity) && b.mulai.getTime() < (a.selesai?.getTime() ?? Infinity);

export function makeVentilasiService(deps: { dal?: Dal; rawat?: SumberRawat } = {}) {
  const { dal = defaultDal, rawat } = deps;

  async function kunjungan(kunjunganId: string) {
    const k = await dal.kunjunganRingkas(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  const rangkaian = (kunjunganId: string): Promise<string[]> => idSerangkai(kunjunganId, rawat);

  async function milik(kunjunganIds: readonly string[], itemId: string): Promise<VentilasiEntity> {
    const item = await dal.findById(itemId);
    if (!item || !kunjunganIds.includes(item.kunjunganId) || item.deletedAt) throw Errors.notFound("Catatan ventilator tidak ditemukan");
    return item;
  }

  function cekRentang(k: { waktuKunjungan: Date }, mulai: Date, selesai: Date | null) {
    if (mulai.getTime() < k.waktuKunjungan.getTime() - SEBELUM_KUNJUNGAN_MS) {
      throw Errors.validation("Jam mulai lebih dari 24 jam sebelum kunjungan dimulai — catat di kunjungan asalnya");
    }
    if (selesai && selesai.getTime() <= mulai.getTime()) throw Errors.validation("Jam selesai harus sesudah jam mulai");
  }

  async function cekTumpang(kunjunganIds: readonly string[], rentang: { mulai: Date; selesai: Date | null }, kecuali?: string) {
    const lain = (await dal.list(kunjunganIds)).filter((e) => e.id !== kecuali);
    const berjalan = lain.find((e) => !e.selesaiAt);
    if (!rentang.selesai && berjalan) throw Errors.conflict("Masih ada ventilasi yang berjalan — catat jam selesainya dulu");
    const bentrok = lain.find((e) => tumpang(rentang, { mulai: e.mulaiAt, selesai: e.selesaiAt }));
    if (bentrok) {
      throw Errors.conflict(
        bentrok.selesaiAt ? "Rentang jam bertumpang-tindih dengan catatan ventilator lain" : "Masih ada ventilasi yang berjalan — catat jam selesainya dulu",
      );
    }
  }

  async function state(kunjunganId: string, _actor: Actor): Promise<VentilasiStateDTO> {
    const k = await kunjungan(kunjunganId);
    const rows = await dal.list(await rangkaian(kunjunganId));
    return {
      items: rows.map((r) => toDTO(r, kunjunganId)),
      dilayani: await sedangDirawat(k),
      kunjunganMulaiAt: k.waktuKunjungan.toISOString(),
      kunjunganSelesaiAt: (await akhirRawatKunjungan(k, new Date()))?.toISOString() ?? null,
    };
  }

  async function mulai(kunjunganId: string, input: MulaiVentilasiInput, actor: Actor): Promise<VentilasiDTO> {
    const k = await kunjungan(kunjunganId);
    if (!(await sedangDirawat(k))) throw Errors.forbiddenState("Ventilator hanya bisa dimulai untuk pasien yang sedang dilayani");
    const m = jam(input.mulai, "Jam mulai");
    cekRentang(k, m, null);
    await cekTumpang(await rangkaian(kunjunganId), { mulai: m, selesai: null });
    try {
      const row = await dal.create({
        kunjunganId,
        jenis: input.jenis,
        jalanNapas: input.jalanNapas,
        mulaiAt: m,
        catatan: input.catatan?.trim() || null,
        mulaiOleh: await resolveActorNama(actor),
        mulaiByUserId: actor.userId,
        mulaiByPegawaiId: actor.pegawaiId,
      });
      return toDTO(row);
    } catch (e) {
      if (isP2002(e)) throw Errors.conflict("Masih ada ventilasi yang berjalan — catat jam selesainya dulu");
      throw e;
    }
  }

  async function selesai(kunjunganId: string, itemId: string, input: SelesaiVentilasiInput, actor: Actor): Promise<VentilasiDTO> {
    await kunjungan(kunjunganId);
    const kunjunganIds = await rangkaian(kunjunganId);
    const item = await milik(kunjunganIds, itemId);
    if (item.selesaiAt) throw Errors.forbiddenState("Ventilasi ini sudah dicatat selesai — pakai koreksi untuk mengubah jamnya");
    const s = jam(input.selesai, "Jam selesai");
    cekRentang(await kunjungan(item.kunjunganId), item.mulaiAt, s);
    await cekTumpang(kunjunganIds, { mulai: item.mulaiAt, selesai: s }, itemId);
    const catatan = input.catatan?.trim();
    const count = await dal.selesai(itemId, item.version, {
      selesaiAt: s,
      caraSelesai: input.caraSelesai,
      ...(catatan ? { catatan: item.catatan ? `${item.catatan}\n${catatan}` : catatan } : {}),
      selesaiOleh: await resolveActorNama(actor),
      selesaiByUserId: actor.userId,
      selesaiByPegawaiId: actor.pegawaiId,
    });
    if (count === 0) throw Errors.conflictVersion("Catatan ventilator sudah diubah pihak lain, muat ulang");
    return toDTO(await milik(kunjunganIds, itemId), kunjunganId);
  }

  async function koreksi(kunjunganId: string, itemId: string, input: KoreksiVentilasiInput, actor: Actor): Promise<VentilasiDTO> {
    const k = await kunjungan(kunjunganId);
    const item = await milik([kunjunganId], itemId);
    if (item.version !== input.expectedVersion) throw Errors.conflictVersion("Catatan ventilator sudah diubah pihak lain, muat ulang");
    const m = jam(input.mulai, "Jam mulai");
    const s = input.selesai === null ? null : jam(input.selesai, "Jam selesai");
    cekRentang(k, m, s);
    await cekTumpang(await rangkaian(kunjunganId), { mulai: m, selesai: s }, itemId);
    try {
      const count = await dal.koreksi(itemId, input.expectedVersion, {
        jenis: input.jenis,
        jalanNapas: input.jalanNapas,
        mulaiAt: m,
        selesaiAt: s,
        caraSelesai: s ? input.caraSelesai : null,
        catatan: input.catatan?.trim() || null,
        koreksiOleh: await resolveActorNama(actor),
        koreksiAlasan: input.alasan.trim(),
        koreksiAt: new Date(),
      });
      if (count === 0) throw Errors.conflictVersion("Catatan ventilator sudah diubah pihak lain, muat ulang");
    } catch (e) {
      if (isP2002(e)) throw Errors.conflict("Masih ada ventilasi yang berjalan — catat jam selesainya dulu");
      throw e;
    }
    return toDTO(await milik([kunjunganId], itemId));
  }

  async function hapus(kunjunganId: string, itemId: string, input: HapusVentilasiInput, actor: Actor): Promise<void> {
    await kunjungan(kunjunganId);
    await milik([kunjunganId], itemId);
    const count = await dal.softDelete(itemId, { deletedOleh: await resolveActorNama(actor), alasanHapus: input.alasan.trim() });
    if (count === 0) throw Errors.notFound("Catatan ventilator tidak ditemukan");
  }

  return { state, mulai, selesai, koreksi, hapus };
}

export const ventilasiService = makeVentilasiService();
