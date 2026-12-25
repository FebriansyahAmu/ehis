// pemeriksaanFisikService — tab Pemeriksaan Fisik (status generalis + per sistem), shared IGD/RI/RJ.
// Append-only "latest wins": list (riwayat) + add (baris baru = re-pemeriksaan).
//  • Isian sistem divalidasi ULANG ke katalog bersama (`periksaIsian`) — sistem/temuan asing ditolak,
//    abnormal wajib bertemuan; sistem tak diperiksa tidak disimpan (bukan "normal").
//  • Riwayat `lingkup=pasien` = semua pemeriksaan pasien lintas kunjungan (perjalanan pasien) —
//    pola riwayat SPRI/resep lintas kunjungan; akses dicatat log akses rekam medis oleh route().
// RBAC di Route: clinical.pemeriksaan (read/create). ABAC careUnit di route() choke-point.

import * as defaultDal from "@/lib/dal/pemeriksaan/pemeriksaanFisikDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { Errors } from "@/lib/errors/appError";
import { simpanSekali } from "@/lib/errors/unik";
import type { Actor } from "@/lib/auth/actor";
import type { PemeriksaanEntity } from "@/lib/dal/pemeriksaan/pemeriksaanFisikDal";
import { bacaSistem, periksaIsian, ratakanTemuan, type HasilSistem } from "@/lib/pemeriksaan/fisik/katalogFisik";
import type { PemeriksaanFisikInput, PemeriksaanFisikDTO } from "@/lib/schemas/pemeriksaan/pemeriksaanFisik";

type Dal = typeof defaultDal;

/** Batas riwayat lintas kunjungan (cukup untuk perjalanan beberapa rawat). */
const BATAS_RIWAYAT_PASIEN = 100;

function s(v: unknown): string { return typeof v === "string" ? v : ""; }
function toOrientasi(v: unknown): { waktu: boolean; tempat: boolean; orang: boolean } {
  const o = (v ?? {}) as Record<string, unknown>;
  return { waktu: o.waktu === true, tempat: o.tempat === true, orang: o.orang === true };
}

function toDTO(e: PemeriksaanEntity): PemeriksaanFisikDTO {
  return {
    id: e.id,
    kunjunganId: e.kunjunganId,
    unit: e.kunjungan.unit,
    noKunjungan: e.kunjungan.noKunjungan,
    waktuPemeriksaan: e.waktuPemeriksaan.toISOString(),
    dokter: e.dokterPemeriksa,
    perawat: e.perawat,
    ku: e.ku,
    kesadaran: e.kesadaran,
    gizi: e.gizi,
    mobilitas: e.mobilitas ?? undefined,
    orientasi: toOrientasi(e.orientasi),
    catatanGeneralis: s(e.catatanGeneralis),
    sistem: bacaSistem(e.sistem),
    temuanAbnormal: e.temuanAbnormal,
    temuanLain: e.temuanLain,
    catatanUmum: s(e.catatanUmum),
    createdAt: e.createdAt.toISOString(),
  };
}

function bersihkanSistem(input: PemeriksaanFisikInput["sistem"]): Record<string, HasilSistem> {
  const out: Record<string, HasilSistem> = {};
  for (const [k, h] of Object.entries(input)) {
    out[k] = {
      status: h.status,
      teks: h.teks.trim(),
      temuan: h.status === "abnormal" ? [...new Set(h.temuan)] : [],
    };
  }
  return out;
}

export function makePemeriksaanFisikService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  /** GET — riwayat per kunjungan (bawaan) atau lintas kunjungan pasien (`pasien`). */
  async function list(
    kunjunganId: string,
    _actor: Actor,
    lingkup: "kunjungan" | "pasien" = "kunjungan",
  ): Promise<PemeriksaanFisikDTO[]> {
    const k = await assertKunjungan(kunjunganId);
    const rows = lingkup === "pasien"
      ? await dal.listByPatient(k.patientId, BATAS_RIWAYAT_PASIEN)
      : await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  /** POST — tambah 1 pemeriksaan (append-only). */
  async function add(
    kunjunganId: string, input: PemeriksaanFisikInput, actor: Actor, permintaanId?: string,
  ): Promise<PemeriksaanFisikDTO> {
    await assertKunjungan(kunjunganId);
    const dokter = await pastikanDokter(input.dokterPemeriksaId, "Dokter pemeriksa", "dokter");
    const sistem = bersihkanSistem(input.sistem);
    const galat = periksaIsian(sistem);
    if (galat.length) throw Errors.validation(galat[0].pesan, { galat });

    const waktu = input.waktuPemeriksaan ? new Date(input.waktuPemeriksaan) : new Date();
    if (Number.isNaN(waktu.getTime())) throw Errors.validation("Waktu pemeriksaan tidak valid");
    if (waktu.getTime() > Date.now() + 5 * 60_000) throw Errors.validation("Waktu pemeriksaan tidak boleh di masa depan");

    const perawat = await resolveActorNama(actor);
    const simpan = () => dal.create({
      id: permintaanId,
      kunjunganId,
      ku: input.ku,
      kesadaran: input.kesadaran,
      gizi: input.gizi,
      orientasi: input.orientasi ?? { waktu: true, tempat: true, orang: true },
      catatanGeneralis: input.catatanGeneralis?.trim() || null,
      sistem: sistem as unknown as Parameters<Dal["create"]>[0]["sistem"],
      temuanAbnormal: ratakanTemuan(sistem),
      temuanLain: [],
      catatanUmum: input.catatanUmum?.trim() || null,
      waktuPemeriksaan: waktu,
      dokterPemeriksa: dokter.nama,
      dokterPegawaiId: dokter.pegawaiId,
      perawat,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
    const tersimpan = async () => {
      const lama = permintaanId ? await dal.findById(permintaanId) : null;
      return lama?.kunjunganId === kunjunganId && lama.authorUserId === actor.userId ? lama : null;
    };
    return toDTO(await simpanSekali(simpan, tersimpan));
  }

  return { list, add };
}

export const pemeriksaanFisikService = makePemeriksaanFisikService();
