// terapiService — tab Terapi (cairan infus · oksigen · transfusi darah), IGD/RI/RJ.
//
// Aturan:
//  - Instruksi baru hanya untuk kunjungan yang sedang dilayani. Dokter menulis langsung (pemberi = akun
//    login). Selain dokter wajib menandai sumber Lisan/Telepon + nama dokter pemberi instruksi (TBAK;
//    PMK 26/2019 pelimpahan delegatif/mandat). Isi instruksi tak pernah diubah — koreksi = hentikan + baru.
//  - Catatan pelaksanaan append-only; transisi (Mulai/Lepas/Reaksi) dijaga aturan murni lib/terapi.
//    Penulisan diserialisasi lewat versi terapi (409 bila kalah balapan). Transfusi: nomor kantong
//    berurutan, golongan kantong dicek terhadap golongan pasien, checklist cek ganda wajib (Zod).
//  - Hapus catatan: hanya catatan TERAKHIR, oleh penulisnya, beralasan. Hapus terapi: penulis, belum
//    ada catatan, beralasan. Akhiri: tak boleh saat pemberian masih berjalan; Dihentikan = beralasan dan
//    oleh dokter / TBAK.
//  - Jam dari form = jam dinding RS (parseClientDateTime); tidak di masa depan (toleransi 5 menit),
//    tidak lebih dari 24 jam sebelum kunjungan dimulai.
// RBAC di Route: clinical.tindakan. ABAC careUnit + kunci rekam medis ditegakkan route().

import type { Prisma } from "@/generated/prisma/client";
import * as defaultDal from "@/lib/dal/terapi/terapiDal";
import { transaction } from "@/lib/db/prisma";
import { resolveActorNama } from "@/lib/services/actorName";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { idSerangkai, type SumberRawat } from "@/lib/services/kunjungan/idSerangkai";
import { sedangDirawat } from "@/lib/services/kunjungan/menungguAdmisi";
import { Errors } from "@/lib/errors/appError";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { BATAS, galatGolongan, type GolAbo, type KomponenDarah, type Rhesus, type SumberInstruksi } from "@/lib/terapi/katalogTerapi";
import { galatTransisi, kantongBerikut, urut } from "@/lib/terapi/aturanTerapi";
import {
  parseDataCatatan,
  type AkhiriTerapiInput, type BuatTerapiInput, type CatatTerapiInput, type CatatanTerapiDTO, type HapusInput,
  type TerapiDTO, type TerapiStateDTO,
} from "@/lib/schemas/terapi/terapi";
import type { Actor } from "@/lib/auth/actor";
import type { CatatanEntity, TerapiEntity } from "@/lib/dal/terapi/terapiDal";
import type { JenisCatatan } from "@/lib/terapi/katalogTerapi";

type Dal = typeof defaultDal;

const TOLERANSI_MS = BATAS.toleransiMasaDepanMenit * 60_000;
const SEBELUM_KUNJUNGAN_MS = 24 * 3_600_000;

const isDokter = (a: Actor) => a.roles.includes("Dokter");

function toCatatanDTO(c: CatatanEntity, kunjunganId: string, actor: Actor): CatatanTerapiDTO {
  return {
    id: c.id,
    jenis: c.jenis as JenisCatatan,
    waktu: c.waktu.toISOString(),
    data: (c.data ?? {}) as Record<string, unknown>,
    catatan: c.catatan,
    oleh: c.oleh,
    milikSaya: c.kunjunganId === kunjunganId && !!actor.userId && c.byUserId === actor.userId,
  };
}

function toDTO(e: TerapiEntity, kunjunganId: string, actor: Actor): TerapiDTO {
  const dariIgd = e.kunjunganId !== kunjunganId;
  return {
    id: e.id,
    dariIgd,
    jenis: e.jenis,
    instruksi: e.instruksi,
    indikasi: e.indikasi,
    sumber: e.sumber as SumberInstruksi,
    dokterInstruksi: e.dokterInstruksi,
    instruksiAt: e.instruksiAt.toISOString(),
    ditulisOleh: e.ditulisOleh,
    status: e.status,
    berakhirAt: e.berakhirAt?.toISOString() ?? null,
    berakhirOleh: e.berakhirOleh,
    alasanBerakhir: e.alasanBerakhir,
    version: e.version,
    milikSaya: !dariIgd && !!actor.userId && e.ditulisByUserId === actor.userId,
    catatan: e.catatan.map((c) => toCatatanDTO(c, kunjunganId, actor)),
  } as unknown as TerapiDTO;
}

/** Entitas → bentuk aturan murni. */
const sebagaiLike = (e: TerapiEntity) => ({
  jenis: e.jenis as TerapiDTO["jenis"],
  status: e.status as TerapiDTO["status"],
  instruksi: (e.instruksi ?? {}) as Record<string, unknown>,
  catatan: e.catatan.map((c) => ({ jenis: c.jenis as JenisCatatan, waktu: c.waktu, data: (c.data ?? {}) as Record<string, unknown> })),
});

function jam(raw: string | undefined, label: string, kunjunganMulai: Date): Date {
  const now = new Date();
  const d = raw ? parseClientDateTime(raw) : now;
  if (!d) throw Errors.validation(`${label} tidak valid`);
  if (d.getTime() > now.getTime() + TOLERANSI_MS) throw Errors.validation(`${label} tidak boleh di masa depan`);
  if (d.getTime() < kunjunganMulai.getTime() - SEBELUM_KUNJUNGAN_MS) {
    throw Errors.validation(`${label} lebih dari 24 jam sebelum kunjungan dimulai`);
  }
  return d;
}

async function pemberiInstruksi(actor: Actor, input: { sumber?: SumberInstruksi; dokterInstruksiId?: string }) {
  const penulis = await resolveActorNama(actor);
  const sumber = input.sumber ?? "Langsung";
  if (sumber === "Langsung") {
    if (!isDokter(actor) && !actor.isSuperuser) {
      throw Errors.validation("Instruksi terapi oleh selain dokter harus dicatat sebagai instruksi lisan/telepon beserta nama dokternya", {
        fields: { sumber: "Pilih Lisan atau Telepon" },
      });
    }
    return { sumber, dokter: { pegawaiId: actor.pegawaiId, nama: penulis }, penulis };
  }
  if (!input.dokterInstruksiId) {
    throw Errors.validation("Pilih dokter pemberi instruksi", { fields: { dokterInstruksiId: "Pilih dokter" } });
  }
  return { sumber, dokter: await pastikanDokter(input.dokterInstruksiId, "Dokter pemberi instruksi", "dokterInstruksiId"), penulis };
}

export function makeTerapiService({ dal = defaultDal, rawat }: { dal?: Dal; rawat?: SumberRawat } = {}) {
  async function kunjungan(id: string) {
    const k = await dal.kunjunganRingkas(id);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function milik(kunjunganIds: readonly string[], itemId: string): Promise<TerapiEntity> {
    const t = await dal.findById(itemId);
    if (!t || !kunjunganIds.includes(t.kunjunganId)) throw Errors.notFound("Terapi tidak ditemukan");
    return t;
  }

  const milikRangkaian = async (kunjunganId: string, itemId: string): Promise<TerapiEntity> => milik(await idSerangkai(kunjunganId, rawat), itemId);

  async function state(kunjunganId: string, actor: Actor): Promise<TerapiStateDTO> {
    const k = await kunjungan(kunjunganId);
    const rows = await dal.list(await idSerangkai(kunjunganId, rawat));
    return { items: rows.map((r) => toDTO(r, kunjunganId, actor)), dilayani: await sedangDirawat(k), kunjunganMulaiAt: k.waktuKunjungan.toISOString() };
  }

  async function buat(kunjunganId: string, input: BuatTerapiInput, actor: Actor): Promise<TerapiDTO> {
    const k = await kunjungan(kunjunganId);
    if (!(await sedangDirawat(k))) throw Errors.forbiddenState("Instruksi terapi hanya untuk pasien yang sedang dilayani");
    const waktu = jam(input.waktu, "Jam instruksi", k.waktuKunjungan);
    const p = await pemberiInstruksi(actor, input);
    const row = await dal.create({
      kunjunganId,
      jenis: input.jenis,
      instruksi: input.instruksi,
      indikasi: input.indikasi.trim(),
      sumber: p.sumber,
      dokterInstruksi: p.dokter.nama,
      dokterInstruksiId: p.dokter.pegawaiId,
      instruksiAt: waktu,
      ditulisOleh: p.penulis,
      ditulisByUserId: actor.userId || null,
      ditulisByPegawaiId: actor.pegawaiId || null,
    });
    return toDTO(row, kunjunganId, actor);
  }

  async function catat(kunjunganId: string, itemId: string, input: CatatTerapiInput, actor: Actor): Promise<TerapiDTO> {
    const k = await kunjungan(kunjunganId);
    const t = await milikRangkaian(kunjunganId, itemId);
    if (t.version !== input.expectedVersion) throw Errors.conflictVersion("Terapi sudah diubah pihak lain, muat ulang");
    const waktu = jam(input.waktu, "Jam catatan", k.waktuKunjungan);

    const parsed = parseDataCatatan(t.jenis as TerapiDTO["jenis"], input.jenis, input.data);
    if (!parsed.ok) throw Errors.validation(Object.values(parsed.galat)[0] ?? "Isian catatan tidak valid", { fields: parsed.galat });

    const like = sebagaiLike(t);
    const galat = galatTransisi(like, input.jenis, waktu);
    if (galat) throw Errors.forbiddenState(galat);

    if (t.jenis === "Transfusi" && input.jenis === "Mulai") {
      const d = parsed.data as { kantongKe: number; golAbo: GolAbo; rhesus: Rhesus; kedaluwarsa: string };
      const ins = like.instruksi as { komponen: KomponenDarah; golAbo: GolAbo; rhesus: Rhesus };
      const berikut = kantongBerikut(like);
      if (d.kantongKe !== berikut) throw Errors.validation(`Kantong berikutnya adalah kantong ke-${berikut}`, { fields: { kantongKe: `Isi ${berikut}` } });
      const gol = galatGolongan(ins.komponen, ins, d);
      if (gol) throw Errors.validation(gol, { fields: { golAbo: gol } });
      const batasEd = parseClientDateTime(`${d.kedaluwarsa}T23:59`);
      if (!batasEd || batasEd.getTime() < waktu.getTime()) {
        throw Errors.validation("Kantong sudah kedaluwarsa — jangan diberikan", { fields: { kedaluwarsa: "Kedaluwarsa" } });
      }
    }

    const oleh = await resolveActorNama(actor);
    await transaction(async (tx) => {
      const n = await dal.naikkanVersi(t.id, input.expectedVersion, tx);
      if (n === 0) throw Errors.conflictVersion("Terapi sudah diubah pihak lain, muat ulang");
      await dal.createCatatan({
        terapiId: t.id,
        kunjunganId,
        jenis: input.jenis,
        waktu,
        data: parsed.data as Prisma.InputJsonValue,
        catatan: input.catatan?.trim() || null,
        oleh,
        byUserId: actor.userId || null,
        byPegawaiId: actor.pegawaiId || null,
      }, tx);
    });
    return toDTO(await milik([t.kunjunganId], itemId), kunjunganId, actor);
  }

  async function hapusCatatan(kunjunganId: string, itemId: string, catatanId: string, input: HapusInput, actor: Actor): Promise<TerapiDTO> {
    await kunjungan(kunjunganId);
    const t = await milikRangkaian(kunjunganId, itemId);
    const c = t.catatan.find((x) => x.id === catatanId);
    if (!c) throw Errors.notFound("Catatan tidak ditemukan");
    if (c.kunjunganId !== kunjunganId) throw Errors.forbidden("Catatan ini ditulis di IGD, jadi tidak bisa dihapus dari sini");
    if (!actor.isSuperuser && c.byUserId !== actor.userId) throw Errors.forbidden("Hanya penulis catatan yang dapat menghapusnya");
    if (t.status !== "Aktif") throw Errors.forbiddenState("Terapi sudah diakhiri — catatan tidak dapat dihapus");
    const terakhir = t.catatan.at(-1);
    if (terakhir?.id !== c.id) throw Errors.forbiddenState("Hanya catatan terakhir yang dapat dihapus");
    const oleh = await resolveActorNama(actor);
    await transaction(async (tx) => {
      const n = await dal.naikkanVersi(t.id, t.version, tx);
      if (n === 0) throw Errors.conflictVersion("Terapi sudah diubah pihak lain, muat ulang");
      await dal.softDeleteCatatan(c.id, { deletedOleh: oleh, alasanHapus: input.alasan.trim() }, tx);
    });
    return toDTO(await milik([t.kunjunganId], itemId), kunjunganId, actor);
  }

  async function akhiri(kunjunganId: string, itemId: string, input: AkhiriTerapiInput, actor: Actor): Promise<TerapiDTO> {
    const k = await kunjungan(kunjunganId);
    const t = await milikRangkaian(kunjunganId, itemId);
    if (t.status !== "Aktif") throw Errors.forbiddenState("Terapi sudah diakhiri");
    if (t.version !== input.expectedVersion) throw Errors.conflictVersion("Terapi sudah diubah pihak lain, muat ulang");
    const like = sebagaiLike(t);
    const terakhir = urut(like.catatan).filter((c) => c.jenis === "Mulai" || c.jenis === "Lepas" || c.jenis === "Reaksi").at(-1);
    if (terakhir?.jenis === "Mulai") throw Errors.forbiddenState("Pemberian masih berjalan — catat lepas/selesai dulu");
    const waktu = jam(input.waktu, "Jam berakhir", k.waktuKunjungan);
    if (terakhir && waktu.getTime() < new Date(terakhir.waktu).getTime()) throw Errors.validation("Jam berakhir lebih awal dari catatan terakhir");

    let oleh = await resolveActorNama(actor);
    if (input.status === "Dihentikan") {
      const p = await pemberiInstruksi(actor, input);
      if (p.sumber !== "Langsung") oleh = `${p.penulis} (instruksi ${p.sumber.toLowerCase()} ${p.dokter.nama})`;
    }
    const n = await dal.akhiri(t.id, input.expectedVersion, {
      status: input.status,
      berakhirAt: waktu,
      berakhirOleh: oleh,
      alasanBerakhir: input.alasan?.trim() || null,
    });
    if (n === 0) throw Errors.conflictVersion("Terapi sudah diubah pihak lain, muat ulang");
    return toDTO(await milik([t.kunjunganId], itemId), kunjunganId, actor);
  }

  async function hapus(kunjunganId: string, itemId: string, input: HapusInput, actor: Actor): Promise<void> {
    await kunjungan(kunjunganId);
    const t = await milik([kunjunganId], itemId);
    if (!actor.isSuperuser && t.ditulisByUserId !== actor.userId) throw Errors.forbidden("Hanya penulis instruksi yang dapat menghapusnya");
    if (t.catatan.length > 0) throw Errors.forbiddenState("Terapi sudah punya catatan pelaksanaan — akhiri dengan Dihentikan, bukan dihapus");
    const n = await dal.softDelete(t.id, { deletedOleh: await resolveActorNama(actor), alasanHapus: input.alasan.trim() });
    if (n === 0) throw Errors.notFound("Terapi tidak ditemukan");
  }

  return { state, buat, catat, hapusCatatan, akhiri, hapus };
}

export const terapiService = makeTerapiService();
