// dischargeAsesmenService — Discharge Planning: Skrining & Asesmen Pemulangan (STARKES 2024 PP 1 m ·
// AKP 5 · KE 3 + input LACE).
// Simpan = append baris baru (latest-wins per kunjungan; jejak revisi utuh); get = revisi
// terkini atau null (belum pernah diisi). pencatat = nama actor (user login). RBAC
// clinical.rekammedis di Route; ABAC careUnit di route() choke-point.

import * as defaultDal from "@/lib/dal/discharge/dischargeAsesmenDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import type { DischargeAsesmenEntity } from "@/lib/dal/discharge/dischargeAsesmenDal";
import {
  type DischargeAsesmenInput, type DischargeAsesmenDTO, type DischargeAsesmenResp,
} from "@/lib/schemas/discharge/dischargeAsesmen";
import {
  KESIAPAN_BELAJAR_KOSONG, LACE_KOSONG, SKRINING_KOSONG,
  type KesiapanBelajar, type LaceInput, type Skrining,
} from "@/lib/discharge/katalogDischarge";

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** JSONB → bentuk tetap (kunci hilang/salah tipe → nilai kosong; baris lama = '{}'). */
function bacaSkrining(v: unknown): Skrining {
  const o = obj(v);
  const out = { ...SKRINING_KOSONG };
  for (const k of Object.keys(out) as (keyof Skrining)[]) out[k] = typeof o[k] === "boolean" ? (o[k] as boolean) : null;
  return out;
}
function bacaKesiapan(v: unknown): KesiapanBelajar {
  const o = obj(v);
  const str = (x: unknown, d: string) => (typeof x === "string" ? x : d);
  const kes = str(o.kesediaan, "");
  return {
    pendidikan: str(o.pendidikan, ""),
    bahasa: str(o.bahasa, KESIAPAN_BELAJAR_KOSONG.bahasa),
    penerjemah: o.penerjemah === true,
    hambatan: Array.isArray(o.hambatan) ? o.hambatan.filter((x): x is string => typeof x === "string") : [],
    kesediaan: kes === "bersedia" || kes === "ragu" || kes === "menolak" ? kes : "",
    nilai: str(o.nilai, ""),
  };
}
function bacaLace(v: unknown): LaceInput {
  const o = obj(v);
  return {
    darurat: typeof o.darurat === "boolean" ? o.darurat : LACE_KOSONG.darurat,
    komorbid: Array.isArray(o.komorbid) ? o.komorbid.filter((x): x is string => typeof x === "string") : [],
    kunjunganIgd: typeof o.kunjunganIgd === "number" ? o.kunjunganIgd : null,
  };
}

type Dal = typeof defaultDal;

function toDTO(e: DischargeAsesmenEntity): DischargeAsesmenDTO {
  return {
    tanggalRencanaKRS: e.tanggalRencanaKrs,
    kondisiPulang: e.kondisiPulang,
    caregiverNama: e.caregiverNama,
    caregiverHubungan: e.caregiverHubungan,
    caregiverKemampuan: e.caregiverKemampuan,
    kebutuhanHomecare: e.kebutuhanHomecare,
    jenisHomecare: e.jenisHomecare,
    kebutuhanAlatBantu: e.kebutuhanAlatBantu,
    alatBantu: e.alatBantu,
    dukunganKeluarga: e.dukunganKeluarga,
    kepatuhanObatSebelumnya: e.kepatuhanObatSebelumnya,
    riwayatReadmisi: e.riwayatReadmisi,
    skrining: bacaSkrining(e.skrining),
    tujuanPulang: e.tujuanPulang,
    transportasi: e.transportasi,
    preferensi: e.preferensi,
    layananLanjutan: e.layananLanjutan,
    kesiapanBelajar: bacaKesiapan(e.kesiapanBelajar),
    lace: bacaLace(e.lace),
    catatan: e.catatan,
    pencatat: e.pencatat,
    updatedAt: e.createdAt.toISOString(),
  };
}

export function makeDischargeAsesmenService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  /** Revisi terkini (null = belum pernah diisi) + konteks tenggat skrining 24 jam. */
  async function get(kunjunganId: string, _actor: Actor): Promise<DischargeAsesmenResp> {
    const k = await assertKunjungan(kunjunganId);
    const [row, pertama] = await Promise.all([dal.latest(kunjunganId), dal.pertamaAt(kunjunganId)]);
    return {
      asesmen: row ? toDTO(row) : null,
      masukAt: (k.dilayaniAt ?? k.waktuKunjungan).toISOString(),
      pertamaAt: pertama ? pertama.toISOString() : null,
    };
  }

  /** Simpan asesmen (append latest-wins; draft parsial sah). */
  async function save(kunjunganId: string, input: DischargeAsesmenInput, actor: Actor): Promise<DischargeAsesmenDTO> {
    await assertKunjungan(kunjunganId);
    const pencatat = await resolveActorNama(actor);
    const row = await dal.create({
      kunjunganId,
      tanggalRencanaKrs: input.tanggalRencanaKRS,
      kondisiPulang: input.kondisiPulang,
      caregiverNama: input.caregiverNama,
      caregiverHubungan: input.caregiverHubungan,
      caregiverKemampuan: input.caregiverKemampuan,
      kebutuhanHomecare: input.kebutuhanHomecare,
      jenisHomecare: input.jenisHomecare,
      kebutuhanAlatBantu: input.kebutuhanAlatBantu,
      alatBantu: input.alatBantu,
      dukunganKeluarga: input.dukunganKeluarga,
      kepatuhanObatSebelumnya: input.kepatuhanObatSebelumnya,
      riwayatReadmisi: input.riwayatReadmisi,
      skrining: input.skrining,
      tujuanPulang: input.tujuanPulang,
      transportasi: input.transportasi,
      preferensi: input.preferensi,
      layananLanjutan: input.layananLanjutan,
      kesiapanBelajar: input.kesiapanBelajar,
      lace: input.lace,
      catatan: input.catatan,
      pencatat,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
    return toDTO(row);
  }

  return { get, save };
}

export const dischargeAsesmenService = makeDischargeAsesmenService();
