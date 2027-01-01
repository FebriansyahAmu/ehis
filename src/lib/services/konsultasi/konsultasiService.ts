// konsultasiService — Konsultasi antar-SMF (closed-loop SBAR, SNARS SKP 2).
// Peminta (tab klinis): create (dokterPeminta = actor) · konfirmasi Selesai (read-back DPJP) ·
// batal saat Terkirim. Konsultan (lintas careUnit): terima (stamp sekali) · jawab — jawaban +
// AUTO-CPPT ke kunjungan asal dalam 1 transaksi (bangsal lihat advis di timeline CPPT).
// Yang membuka dan menjawab hanya dokter yang dituju dan dokter SMF tujuan (bolehMenjawab).

import * as defaultDal from "@/lib/dal/konsultasi/konsultasiDal";
import * as defaultKonsultanDal from "@/lib/dal/konsultasi/konsultanDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as cpptDal from "@/lib/dal/cppt/cpptDal";
import { transaction } from "@/lib/db/prisma";
import { bolehMenjawab, dokterSmf, smfDokter, type DokterPenjawab } from "@/lib/konsultasi/penjawab";
import { cariSmf } from "@/lib/konsultasi/smf";
import { namaTampilPegawai, resolveActorNama } from "@/lib/services/actorName";
import { cariDpjp } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { spesialistikDokter } from "@/lib/spri/smfPoli";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { rsDayKey, rsJam } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { KonsultasiEntity } from "@/lib/dal/konsultasi/konsultasiDal";
import {
  type KonsultasiCreateInput, type KonsultasiJawabInput, type KonsultasiWorklistQuery,
  type KonsultanDTO, type KonsultasiDTO, type KonsultasiWorklistDTO,
  type KonsultasiUrgency, type KonsultasiStatus,
} from "@/lib/schemas/konsultasi/konsultasi";

type Dal = typeof defaultDal;

function asUrgency(v: string): KonsultasiUrgency {
  return v === "CITO" || v === "Urgen" ? v : "Rutin";
}

function asStatus(v: string): KonsultasiStatus {
  return v === "Diterima" || v === "Dijawab" || v === "Selesai" || v === "Ditolak" ? v : "Terkirim";
}

const hhmm = (d: Date | null) => (d ? rsJam(d) : undefined);

function toDTO(e: KonsultasiEntity): KonsultasiDTO {
  return {
    id: e.id,
    kunjunganId: e.kunjunganId,
    noRM: e.kunjungan.pasien.noRm,
    tanggalRequest: rsDayKey(e.createdAt),
    waktuRequest: rsJam(e.createdAt),
    urgency: asUrgency(e.urgency),
    smfId: e.smfId,
    smfNama: e.smfNama,
    smfSingkatan: e.smfSingkatan,
    dokterKonsultan: e.dokterKonsultan ?? undefined,
    dokterPeminta: e.dokterPeminta,
    situation: e.situation,
    background: e.background,
    assessment: e.assessment,
    recommendation: e.recommendation,
    status: asStatus(e.status),
    waktuDiterima: hhmm(e.diterimaAt),
    waktuDijawab: hhmm(e.dijawabAt),
    waktuSelesai: hhmm(e.selesaiAt),
    jawaban: e.dijawabAt
      ? {
          konsultan: e.konsultanNama ?? "",
          asesmen: e.jawabanAsesmen,
          rekomendasi: e.jawabanRekomendasi,
          tindakLanjut: e.jawabanTindakLanjut,
          followUp: e.jawabanFollowUp ?? undefined,
        }
      : undefined,
  };
}

type Penjawab = DokterPenjawab | "semua";

const berhak = (penjawab: Penjawab, e: KonsultasiEntity): boolean => penjawab === "semua" || bolehMenjawab(penjawab, e);

const ditangani = (penjawab: Penjawab, { diterimaPegawaiId, konsultanPegawaiId }: KonsultasiEntity): boolean =>
  penjawab === "semua" || [diterimaPegawaiId, konsultanPegawaiId].includes(penjawab.pegawaiId);

const toWorklistDTO = (penjawab: Penjawab) => (e: KonsultasiEntity): KonsultasiWorklistDTO => ({
  ...toDTO(e),
  pasienNama: e.kunjungan.pasien.nama,
  area: e.kunjungan.areaRawat,
  noKunjungan: e.kunjungan.noKunjungan,
  bisaMenjawab: berhak(penjawab, e),
  bisaDibuka: ditangani(penjawab, e),
});

const tidakDitemukan = () => Errors.notFound("Konsultasi ini tidak ditemukan atau tidak ditujukan kepada Anda");

interface Ketergantungan {
  dal?: Dal;
  konsultanDal?: typeof defaultKonsultanDal;
  cariDokter?: typeof cariDpjp;
}

export function makeKonsultasiService({ dal = defaultDal, konsultanDal = defaultKonsultanDal, cariDokter = cariDpjp }: Ketergantungan = {}) {
  async function penjawabDari({ isSuperuser, pegawaiId }: Actor): Promise<Penjawab | null> {
    if (isSuperuser) return "semua";
    return pegawaiId ? cariDokter(pegawaiId) : null;
  }

  async function muatMilik(id: string, actor: Actor): Promise<{ item: KonsultasiEntity; penjawab: Penjawab }> {
    const [item, penjawab] = await Promise.all([dal.findById(id), penjawabDari(actor)]);
    if (!item || !penjawab || !(berhak(penjawab, item) || ditangani(penjawab, item))) throw tidakDitemukan();
    return { item, penjawab };
  }

  async function listKonsultan(): Promise<KonsultanDTO[]> {
    return (await konsultanDal.listPenjawab()).map((d) => ({
      pegawaiId: d.id,
      nama: namaTampilPegawai(d),
      spesialistik: spesialistikDokter({ spesialistik: d.spesialistik, spesialisKode: d.dokter?.spesialisKode }),
    }));
  }

  async function tujuan({ smfId, konsultanPegawaiId }: KonsultasiCreateInput) {
    const smf = cariSmf(smfId);
    if (!smf) throw galatIsian({ smfId: "Pilih SMF tujuan" });
    const penjawab = await listKonsultan();
    const dokter = konsultanPegawaiId ? penjawab.find(({ pegawaiId }) => pegawaiId === konsultanPegawaiId) : null;
    if (dokter === undefined) throw galatIsian({ konsultanPegawaiId: "Akun dokter ini tidak bisa menjawab konsultasi. Pilih lagi dari daftar." });
    if (!dokter && !penjawab.some((d) => dokterSmf(d, smfId))) {
      throw galatIsian({ konsultanPegawaiId: `Belum ada dokter ${smf.nama} yang akunnya bisa menjawab konsultasi. Pilih dokter yang akan menjawab.` });
    }
    return { smfId, smfNama: smf.nama, smfSingkatan: smf.singkatan, dokterKonsultan: dokter?.nama ?? null, ditujuPegawaiId: dokter?.pegawaiId ?? null };
  }

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  /** Item milik kunjungan (anti-IDOR endpoint nested). */
  async function findInKunjungan(kunjunganId: string, itemId: string) {
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId) {
      throw Errors.notFound("Konsultasi tidak ditemukan pada kunjungan ini");
    }
    return item;
  }

  // ── Sisi peminta (tab klinis, careUnit ABAC) ─────────────────────────────

  async function listForKunjungan(kunjunganId: string, _actor: Actor): Promise<KonsultasiDTO[]> {
    await assertKunjungan(kunjunganId);
    return (await dal.listByKunjungan(kunjunganId)).map(toDTO);
  }

  async function create(kunjunganId: string, input: KonsultasiCreateInput, actor: Actor): Promise<KonsultasiDTO> {
    await assertKunjungan(kunjunganId);
    const [dituju, dokterPeminta] = await Promise.all([tujuan(input), resolveActorNama(actor)]);
    const row = await dal.create({
      kunjunganId,
      urgency: input.urgency,
      ...dituju,
      situation: input.situation,
      background: input.background ?? "",
      assessment: input.assessment ?? "",
      recommendation: input.recommendation,
      dokterPeminta,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
    return toDTO(row);
  }

  /** Konfirmasi selesai (read-back) oleh DPJP peminta. */
  async function selesai(kunjunganId: string, itemId: string, actor: Actor): Promise<KonsultasiDTO> {
    await assertKunjungan(kunjunganId);
    await findInKunjungan(kunjunganId, itemId);
    const oleh = await resolveActorNama(actor);
    const n = await dal.selesai(itemId, oleh);
    if (n === 0) throw Errors.conflict("Konsultasi belum dijawab atau sudah selesai");
    return toDTO((await dal.findById(itemId))!);
  }

  /** Batalkan permintaan — hanya saat masih Terkirim. */
  async function batal(kunjunganId: string, itemId: string, _actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    await findInKunjungan(kunjunganId, itemId);
    const n = await dal.softDelete(itemId);
    if (n === 0) throw Errors.conflict("Konsultasi sudah diterima konsultan — tidak bisa dibatalkan");
  }

  // ── Sisi konsultan (worklist, lintas careUnit) ───────────────────────────

  async function listWorklist(query: KonsultasiWorklistQuery, actor: Actor): Promise<KonsultasiWorklistDTO[]> {
    const penjawab = await penjawabDari(actor);
    if (!penjawab) return [];
    const status = query.status ?? "aktif";
    const statuses =
      status === "semua" ? undefined
      : status === "aktif" ? ["Terkirim", "Diterima"]
      : [status];
    const petugas = penjawab === "semua" ? null : { pegawaiId: penjawab.pegawaiId, smfIds: smfDokter(penjawab) };
    return (await dal.listWorklist(statuses, petugas)).map(toWorklistDTO(penjawab));
  }

  async function getById(id: string, actor: Actor): Promise<KonsultasiWorklistDTO> {
    const { item, penjawab } = await muatMilik(id, actor);
    return toWorklistDTO(penjawab)(item);
  }

  /** Terima (stamp sekali) oleh konsultan. */
  async function terima(id: string, actor: Actor): Promise<KonsultasiWorklistDTO> {
    const { penjawab } = await muatMilik(id, actor);
    const n = await dal.terima(id, { nama: await resolveActorNama(actor), pegawaiId: actor.pegawaiId });
    if (n === 0) throw Errors.conflict("Konsultasi sudah diterima atau tidak lagi menunggu");
    return toWorklistDTO(penjawab)((await dal.findById(id))!);
  }

  /** Jawab + AUTO-CPPT ke kunjungan asal (1 transaksi). */
  async function jawab(id: string, input: KonsultasiJawabInput, actor: Actor): Promise<KonsultasiWorklistDTO> {
    const { item, penjawab } = await muatMilik(id, actor);
    const konsultan = await resolveActorNama(actor);

    await transaction(async (tx) => {
      const n = await dal.jawab(id, {
        konsultanNama: konsultan,
        konsultanUserId: actor.userId,
        konsultanPegawaiId: actor.pegawaiId,
        jawabanAsesmen: input.asesmen,
        jawabanRekomendasi: input.rekomendasi,
        jawabanTindakLanjut: input.tindakLanjut,
        jawabanFollowUp: input.followUp ?? null,
      }, tx);
      if (n === 0) throw Errors.conflict("Konsultasi belum diterima atau sudah dijawab");

      // Auto-CPPT: advis konsultan tercatat di timeline kunjungan asal (SNARS SKP 2).
      await cpptDal.create({
        kunjunganId: item.kunjunganId,
        profesi: "Dokter",
        penulis: konsultan,
        jenisCatatan: "SOAP",
        subjektif: `Jawaban konsultasi SMF ${item.smfNama} atas permintaan ${item.dokterPeminta}.`,
        objektif: null,
        asesmen: input.asesmen,
        planning: input.rekomendasi,
        instruksi: input.followUp
          ? `${input.tindakLanjut}\nKontrol kembali: ${input.followUp}`
          : input.tindakLanjut,
        verified: null,
        flagged: false,
        waktuCatatan: new Date(),
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
    });

    return toWorklistDTO(penjawab)((await dal.findById(id))!);
  }

  return { listKonsultan, listForKunjungan, create, selesai, batal, listWorklist, getById, terima, jawab };
}

export const konsultasiService = makeKonsultasiService();
