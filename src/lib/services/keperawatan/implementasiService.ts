// implementasiService — Implementasi asuhan keperawatan (tahap ke-4 proses keperawatan).
// Catat satu sesi (satu diagnosa, satu waktu, ≥1 tindakan SIKI) · daftar per kunjungan · hapus
// lunak beralasan (hanya penulis / superuser). RBAC di Route: clinical.keperawatan; ABAC careUnit
// + kunci rekam medis di route() choke-point. Aturan isian = validasiItem bersama FE.

import { randomUUID } from "node:crypto";
import * as defaultDal from "@/lib/dal/keperawatan/implementasiDal";
import * as asuhanDal from "@/lib/dal/keperawatan/asuhanKeperawatanDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { Errors } from "@/lib/errors/appError";
import { simpanSekali } from "@/lib/errors/unik";
import type { Actor } from "@/lib/auth/actor";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import type { Shift } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import {
  galatWaktu, sifatBawaan, validasiItem,
  type AlasanTidak, type KategoriTindakan, type SifatTindakan, type StatusPelaksanaan,
} from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { ImplementasiEntity } from "@/lib/dal/keperawatan/implementasiDal";
import type {
  CatatImplementasiInput, HapusImplementasiInput, ImplementasiDTO, ImplementasiItemInput,
} from "@/lib/schemas/keperawatan/implementasi";

type Dal = typeof defaultDal;

function toDTO(r: ImplementasiEntity, actor: Actor): ImplementasiDTO {
  return {
    id: r.id,
    asuhanId: r.asuhanId,
    sesiId: r.sesiId,
    diagnosa: r.asuhan.diagnosa,
    kodeSdki: r.asuhan.kodeSdki,
    kategori: r.kategori as KategoriTindakan,
    tindakan: r.tindakan,
    dariRencana: r.dariRencana,
    status: r.status as StatusPelaksanaan,
    respon: r.respon ?? "",
    alasan: (r.alasan as AlasanTidak | null) ?? null,
    alasanCatatan: r.alasanCatatan ?? "",
    sifat: r.sifat as SifatTindakan,
    pemberiInstruksi: r.pemberiInstruksi ?? "",
    waktu: r.waktu.toISOString(),
    shift: r.shift as Shift,
    perawat: r.perawat,
    milikSaya: !!r.authorUserId && r.authorUserId === actor.userId,
  };
}

const kosong = (v?: string) => (v && v.trim() ? v.trim() : null);

async function pemberiInstruksi({ sifat, pemberiInstruksi: nama, pemberiInstruksiId }: ImplementasiItemInput, urut: number) {
  if (sifat === "Delegasi" && pemberiInstruksiId) {
    const dokter = await pastikanDokter(pemberiInstruksiId, "Dokter pemberi instruksi", `items.${urut}.pemberiInstruksi`);
    return { pemberiInstruksi: dokter.nama, pemberiInstruksiId: dokter.pegawaiId };
  }
  return { pemberiInstruksi: sifat === "Kolaborasi" ? kosong(nama) : null, pemberiInstruksiId: null };
}

export function makeImplementasiService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function kunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function list(kunjunganId: string, actor: Actor): Promise<ImplementasiDTO[]> {
    await kunjungan(kunjunganId);
    const rows = await dal.listByKunjungan(kunjunganId);
    return rows.map((r) => toDTO(r, actor));
  }

  async function sudahTercatat(kunjunganId: string, sesiId: string, actor: Actor): Promise<number | null> {
    const row = await dal.findById(sesiId);
    return row?.kunjunganId === kunjunganId && row.authorUserId === actor.userId && !row.deletedAt ? 1 : null;
  }

  async function catat(
    kunjunganId: string, input: CatatImplementasiInput, actor: Actor, permintaanId?: string,
  ): Promise<ImplementasiDTO[]> {
    const k = await kunjungan(kunjunganId);
    const asuhan = await asuhanDal.findById(input.asuhanId);
    if (!asuhan || asuhan.kunjunganId !== kunjunganId || asuhan.deletedAt) {
      throw Errors.notFound("Diagnosa keperawatan tidak ditemukan");
    }

    const waktu = input.waktu ? parseClientDateTime(input.waktu) : new Date();
    if (!waktu) throw Errors.validation("Waktu pelaksanaan tidak valid", { fields: { waktu: "Waktu tidak valid" } });
    const gw = galatWaktu(waktu, new Date(), k.dilayaniAt ?? k.waktuKunjungan);
    if (gw) throw Errors.validation(gw, { fields: { waktu: gw } });

    // Aturan lintas-isian per tindakan (sama persis dengan form).
    const galat: Record<string, string> = {};
    input.items.forEach((it, i) => {
      for (const [f, m] of Object.entries(validasiItem(it))) if (m) galat[`items.${i}.${f}`] = m;
    });
    if (Object.keys(galat).length > 0) {
      throw Errors.validation("Lengkapi isian implementasi", { fields: galat });
    }

    const [perawat, aturan] = await Promise.all([resolveActorNama(actor), muatAturanShift()]);
    const sesiId = permintaanId ?? randomUUID();
    const { shift } = dinasSaat(aturan, waktu);
    const baris = await Promise.all(input.items.map(async (it, urut) => {
      const dilakukan = it.status === "Dilakukan";
      const sifat = it.sifat ?? sifatBawaan(it.kategori);
      return {
        id: urut === 0 ? sesiId : randomUUID(),
        kunjunganId,
        asuhanId: asuhan.id,
        sesiId,
        kategori: it.kategori,
        tindakan: it.tindakan.trim(),
        dariRencana: it.dariRencana ?? true,
        status: it.status,
        respon: kosong(it.respon),
        alasan: dilakukan ? null : (it.alasan ?? null),
        alasanCatatan: dilakukan ? null : kosong(it.alasanCatatan),
        sifat,
        ...await pemberiInstruksi({ ...it, sifat }, urut),
        waktu,
        shift,
        perawat,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      };
    }));
    await simpanSekali(() => dal.createMany(baris), () => sudahTercatat(kunjunganId, sesiId, actor));
    return list(kunjunganId, actor);
  }

  async function hapus(kunjunganId: string, itemId: string, input: HapusImplementasiInput, actor: Actor): Promise<void> {
    await kunjungan(kunjunganId);
    const row = await dal.findById(itemId);
    if (!row || row.kunjunganId !== kunjunganId || row.deletedAt) {
      throw Errors.notFound("Catatan implementasi tidak ditemukan");
    }
    if (!actor.isSuperuser && row.authorUserId !== actor.userId) {
      throw Errors.forbidden("Hanya perawat yang mencatat yang dapat menghapus catatan ini");
    }
    const count = await dal.softDelete(itemId, { deletedOleh: await resolveActorNama(actor), alasanHapus: input.alasan.trim() });
    if (count === 0) throw Errors.notFound("Catatan implementasi tidak ditemukan");
  }

  return { list, catat, hapus };
}

export const implementasiService = makeImplementasiService();
