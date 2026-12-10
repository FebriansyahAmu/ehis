import "server-only";

/**
 * Catatan & komentar klaim — C-A23 (tabel C-S10). Data internal RS, tidak dikirim ke E-Klaim/BPJS.
 *
 * Aturan:
 * • catatan  = keterangan tetap yang menyertai klaim; bisa disematkan. Tidak punya status/balasan.
 * • komentar = diskusi tim; status terbuka → selesai (siapa pun yang berhak ubah), bisa dibalas.
 * • Ubah isi & hapus hanya oleh penulisnya (dibandingkan dengan akun login, bukan klaim klien).
 * • Tidak menaikkan `klaim.version` → menulis catatan tidak membatalkan simpan koding yang sedang berjalan.
 * • Klaim yang dihapus → 404 (catatan ikut tak terjangkau).
 * Setiap tulis mengembalikan daftar terbaru (disematkan dulu, lalu terbaru) — klien tidak perlu memuat ulang.
 */

import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import * as catatanDal from "@/lib/dal/eklaim/catatanDal";
import type { BalasKomentarInput, CatatanKlaimDTO, TambahCatatanInput, TopikCatatan, UbahCatatanInput } from "@/lib/schemas/eklaim/catatan";
import { resolveActorNama } from "@/lib/services/actorName";
import { muatKlaim } from "./klaimService";

type Baris = Awaited<ReturnType<typeof catatanDal.listByKlaim>>[number];

const PERAN: Record<string, string> = {
  Koder: "Koder",
  Verifikator: "Verifikator internal",
  Casemix: "Casemix",
  Admin: "Admin",
};

/** Peran tampilan saat menulis — peran klaim lebih dulu, lalu peran pertama akun. */
export function peranDari(roles: readonly string[]): string {
  for (const r of ["Koder", "Verifikator", "Casemix"]) if (roles.includes(r)) return PERAN[r];
  const r = roles[0];
  return r ? (PERAN[r] ?? r.replace(/_/g, " ")) : "Pengguna";
}

const milik = (b: { authorUserId: string | null }, actor: Actor) => b.authorUserId !== null && b.authorUserId === actor.userId;

/** Baris DB → DTO (induk + balasannya), disematkan dulu lalu terbaru. Murni — diuji. */
export function susunDaftar(baris: readonly Baris[], klaimId: string, userId: string): CatatanKlaimDTO[] {
  const saya = (b: Baris) => b.authorUserId !== null && b.authorUserId === userId;
  const induk = baris.filter((b) => !b.parentId);
  const anak = new Map<string, Baris[]>();
  for (const b of baris) if (b.parentId) anak.set(b.parentId, [...(anak.get(b.parentId) ?? []), b]);
  return induk
    .map<CatatanKlaimDTO>((b) => ({
      id: b.id,
      klaimId,
      jenis: b.jenis === "komentar" ? "komentar" : "catatan",
      topik: b.topik as TopikCatatan,
      isi: b.isi,
      oleh: b.authorNama,
      peran: b.peran,
      milikSaya: saya(b),
      at: b.createdAt.toISOString(),
      diubahAt: b.diubahAt?.toISOString() ?? null,
      disematkan: b.jenis === "catatan" && b.disematkan,
      status: b.jenis === "komentar" ? (b.status === "selesai" ? "selesai" : "terbuka") : null,
      selesai: b.jenis === "komentar" && b.status === "selesai" && b.selesaiAt ? { oleh: b.selesaiOleh ?? "—", at: b.selesaiAt.toISOString() } : null,
      balasan: (anak.get(b.id) ?? []).map((a) => ({ id: a.id, isi: a.isi, oleh: a.authorNama, peran: a.peran, milikSaya: saya(a), at: a.createdAt.toISOString() })),
    }))
    .sort((a, b) => Number(b.disematkan) - Number(a.disematkan) || b.at.localeCompare(a.at));
}

async function daftar(klaimId: string, actor: Actor): Promise<CatatanKlaimDTO[]> {
  return susunDaftar(await catatanDal.listByKlaim(klaimId), klaimId, actor.userId);
}

async function penulis(actor: Actor) {
  return { authorNama: await resolveActorNama(actor), authorUserId: actor.userId || null, authorPegawaiId: actor.pegawaiId || null, peran: peranDari(actor.roles) };
}

async function induk(klaimId: string, catatanId: string) {
  await muatKlaim(klaimId);
  const c = await catatanDal.findHidup(klaimId, catatanId);
  if (!c || c.parentId) throw Errors.notFound("Catatan sudah dihapus atau tidak ditemukan — muat ulang daftar catatan");
  return c;
}

export async function listCatatan(klaimId: string, actor: Actor): Promise<CatatanKlaimDTO[]> {
  await muatKlaim(klaimId);
  return daftar(klaimId, actor);
}

export async function tambahCatatan(klaimId: string, input: TambahCatatanInput, actor: Actor): Promise<CatatanKlaimDTO[]> {
  await muatKlaim(klaimId);
  await catatanDal.create({
    klaimId,
    jenis: input.jenis,
    topik: input.topik,
    isi: input.isi,
    status: input.jenis === "komentar" ? "terbuka" : null,
    ...(await penulis(actor)),
  });
  return daftar(klaimId, actor);
}

export async function ubahCatatan(klaimId: string, catatanId: string, input: UbahCatatanInput, actor: Actor): Promise<CatatanKlaimDTO[]> {
  const c = await induk(klaimId, catatanId);
  if ("isi" in input) {
    if (!milik(c, actor)) throw Errors.forbidden("Hanya penulisnya yang bisa mengubah tulisan ini");
    await catatanDal.ubahIsi(c.id, input.isi);
  } else if ("disematkan" in input) {
    if (c.jenis !== "catatan") throw Errors.validation("Hanya catatan yang bisa disematkan — komentar ditandai selesai");
    await catatanDal.ubahSematan(c.id, input.disematkan);
  } else {
    if (c.jenis !== "komentar") throw Errors.validation("Hanya komentar yang punya status selesai");
    await catatanDal.ubahStatus(c.id, input.status, input.status === "selesai" ? await resolveActorNama(actor) : null);
  }
  return daftar(klaimId, actor);
}

export async function balasKomentar(klaimId: string, catatanId: string, input: BalasKomentarInput, actor: Actor): Promise<CatatanKlaimDTO[]> {
  const c = await induk(klaimId, catatanId);
  if (c.jenis !== "komentar") throw Errors.validation("Catatan tidak bisa dibalas — tulis komentar bila ingin berdiskusi");
  await catatanDal.create({ klaimId, parentId: c.id, jenis: "komentar", topik: c.topik, isi: input.isi, status: null, ...(await penulis(actor)) });
  return daftar(klaimId, actor);
}

export async function hapusCatatan(klaimId: string, catatanId: string, actor: Actor): Promise<CatatanKlaimDTO[]> {
  const c = await induk(klaimId, catatanId);
  if (!milik(c, actor)) throw Errors.forbidden("Hanya penulisnya yang bisa menghapus tulisan ini");
  await catatanDal.softDelete(c.id);
  return daftar(klaimId, actor);
}
