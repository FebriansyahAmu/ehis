// pemeriksaanPenunjangService — tab Pemeriksaan, sub Penunjang (diagnostik bedside non-Lab/Rad).
// Daftar hidup: list · add (tambah hasil) · remove (soft-delete; koreksi = hapus + baris baru).
// Isian terstruktur divalidasi terhadap katalog bersama (src/lib/pemeriksaan/penunjang): kunci asing &
// isian tersembunyi dibuang, angka dicek rentang. hasil = narasi input ATAU disusun dari isian.
// pemeriksa = input override ATAU nama actor. waktu = input (jam dinding RS / ISO) ATAU now().
// RBAC di Route: clinical.pemeriksaan (read/create/delete). ABAC careUnit di route() choke-point.

import * as defaultDal from "@/lib/dal/pemeriksaan/pemeriksaanPenunjangDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { Errors } from "@/lib/errors/appError";
import { parseClientDateTime, rsTimeZone } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { PenunjangEntity } from "@/lib/dal/pemeriksaan/pemeriksaanPenunjangDal";
import { VERSI_DATA, evaluasi, formUntuk, validasiIsian, type Isian, type Kategori } from "@/lib/pemeriksaan/penunjang";
import {
  KATEGORI_PENUNJANG, type PemeriksaanPenunjangInput, type PemeriksaanPenunjangDTO,
} from "@/lib/schemas/pemeriksaan/pemeriksaanPenunjang";

type Dal = typeof defaultDal;

let fmtCache: { tz: string; tanggal: Intl.DateTimeFormat; jam: Intl.DateTimeFormat } | null = null;
function formatter() {
  const tz = rsTimeZone();
  if (fmtCache?.tz !== tz) {
    fmtCache = {
      tz,
      tanggal: new Intl.DateTimeFormat("id-ID", { timeZone: tz, day: "2-digit", month: "short", year: "numeric" }),
      jam: new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }),
    };
  }
  return fmtCache;
}

function isianDari(data: unknown): Isian | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const isian = (data as { isian?: unknown }).isian;
  return isian && typeof isian === "object" && !Array.isArray(isian) ? (isian as Isian) : null;
}

function kategoriDari(v: string | null): Kategori | null {
  return v && (KATEGORI_PENUNJANG as readonly string[]).includes(v) ? (v as Kategori) : null;
}

function toDTO(e: PenunjangEntity): PemeriksaanPenunjangDTO {
  const f = formatter();
  return {
    id: e.id,
    jenis: e.jenis,
    keterangan: e.keterangan,
    hasil: e.hasil,
    kesimpulan: e.kesimpulan,
    kategori: kategoriDari(e.kategori),
    isian: isianDari(e.data),
    pemeriksa: e.pemeriksa,
    waktu: e.waktu ? e.waktu.toISOString() : "",
    tanggal: e.waktu ? f.tanggal.format(e.waktu) : "",
    jam: e.waktu ? f.jam.format(e.waktu) : "",
  };
}

export function makePemeriksaanPenunjangService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function assertMilik(kunjunganId: string, itemId: string): Promise<PenunjangEntity> {
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Pemeriksaan penunjang tidak ditemukan");
    }
    return item;
  }

  // GET — daftar penunjang aktif per kunjungan (terbaru dulu).
  async function list(kunjunganId: string, _actor: Actor): Promise<PemeriksaanPenunjangDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  // POST — tambah 1 hasil penunjang.
  async function add(
    kunjunganId: string, input: PemeriksaanPenunjangInput, actor: Actor,
  ): Promise<PemeriksaanPenunjangDTO> {
    await assertKunjungan(kunjunganId);

    // Isian terstruktur hanya untuk jenis ber-katalog; dibersihkan & divalidasi di sini (bukan percaya FE).
    const form = formUntuk(input.jenis);
    let isian: Isian | null = null;
    if (input.isian && form && form.seksi.length > 0) {
      const v = validasiIsian(form, input.isian);
      if (v.galat.length) throw Errors.validation("Isian pemeriksaan tidak valid", { isian: v.galat });
      isian = Object.keys(v.isian).length ? v.isian : null;
    }

    const hasil = input.hasil?.trim() || (form && isian ? evaluasi(form, isian).narasi : "");
    if (!hasil) throw Errors.validation("Isi minimal satu temuan atau tulis hasil/interpretasi");

    let waktu = new Date();
    if (input.waktu?.trim()) {
      const w = parseClientDateTime(input.waktu);
      if (!w) throw Errors.validation("Waktu pemeriksaan tidak valid");
      waktu = w;
    }

    const pemeriksa = input.pemeriksa?.trim() || (await resolveActorNama(actor));
    const row = await dal.create({
      kunjunganId,
      jenis: input.jenis,
      keterangan: input.keterangan?.trim() ?? "",
      hasil: hasil.slice(0, 4000),
      kesimpulan: input.kesimpulan?.trim() ?? "",
      kategori: input.kategori ?? null,
      data: isian ? { versi: VERSI_DATA, isian } : null,
      waktu,
      pemeriksa,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
    return toDTO(row);
  }

  // DELETE — soft-delete (jejak medico-legal).
  async function remove(kunjunganId: string, itemId: string, _actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    await assertMilik(kunjunganId, itemId);
    await dal.softDelete(itemId);
  }

  return { list, add, remove };
}

export const pemeriksaanPenunjangService = makePemeriksaanPenunjangService();
