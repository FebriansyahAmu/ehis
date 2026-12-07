import "server-only";

/**
 * Sinkronisasi klaim dengan E-Klaim: kirim ulang data (C-A05), tarik data (C-A16), kirim individual
 * (C-A13), status verifikasi BPJS manual (C-A15) & dari web service (C-A15 segarkan).
 *
 * E-Klaim = sumber kebenaran tahap & status kirim (EKL-R11): tarik/segarkan MENGADOPSI keadaan E-Klaim.
 * Panggilan E-Klaim di luar transaksi DB; hasil disimpan sesudahnya (EKL-R4).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import type { HasilIdrgWs, HasilInacbgWs } from "@/lib/eklaim/server/kontrak";
import { resolveActorNama } from "@/lib/services/actorName";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type { CatatStatusBpjsInput, KlaimDetailDTO, KlaimTahap, StatusBpjs } from "@/lib/schemas/eklaim/klaim";
import { acuanPeriode, muatKonteks } from "./episodeService";
import { bangunDataKlaim } from "./isianKlaim";
import { indeksTahap, tahapDari } from "./klaimMapper";
import { galatDto, galatKeAppError, modeKlaim, panggilTeraudit, resolveKoneksi, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { anggotaTarif, detailDto, episodeKlaim, muatKlaim, tdEpisode, wajibNikKoder } from "./klaimService";
import { runIdrgDari, runInacbgDari } from "./groupingMapper";
import { galatIm, samaDenganTersimpan, siapkanKodingInacbg } from "./kodingInacbgCermin";
import { uraiNotasi } from "./notasiKode";
import { hitungTarifRs } from "./tarifRs";

function cekVersi(k: KlaimRow, expectedVersion: number) {
  if (k.version !== expectedVersion) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
}

async function konteksPanggil(actor: Actor, k: KlaimRow): Promise<KonteksPanggil> {
  return { actor, actorNama: await resolveActorNama(actor), klaimId: k.id, noSep: k.noSep, klaimMode: modeKlaim(k.mode) };
}

// ── C-A05 kirim ulang data ──────────────────────────────────

/** Tahap yang tidak lagi berlaku sesudah isian berubah: grouping belum final harus diulang. */
const MUNDUR: Partial<Record<KlaimTahap, KlaimTahap>> = { IdrgGrouped: "Draft", InacbgGrouped: "InacbgKoding" };

export async function kirimUlangData(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const k = await muatKlaim(id);
  cekVersi(k, expectedVersion);
  const tahap = tahapDari(k.tahap);
  if (indeksTahap(tahap) >= indeksTahap("Final")) {
    throw Errors.forbiddenState("Klaim sudah final — buka final klaim di E-Klaim dulu untuk mengubah data (E2009)");
  }
  await denganKunciSep(k.noSep, async () => {
    const ep = await episodeKlaim(k);
    const [ctx, koneksi, nik, pc, td] = await Promise.all([
      muatKonteks([ep]),
      resolveKoneksi(),
      wajibNikKoder(actor),
      konteksPanggil(actor, k),
      tdEpisode(ep),
    ]);
    const tarif = await hitungTarifRs(anggotaTarif(ep, ctx), ctx);
    const data = bangunDataKlaim(ep, ctx, tarif, { coderNik: nik, koderNama: pc.actorNama, kodeTarif: koneksi.kodeTarif, td });
    const hasil = await panggilTeraudit(pc, METHOD.setClaimData, data.setClaimData, { nomor_sep: k.noSep }, koneksi);
    if (!hasil.ok) {
      await klaimDal.updateSistem(k.id, { galat: galatDto(hasil.error, METHOD.setClaimData) });
      throw galatKeAppError(hasil.error, METHOD.setClaimData);
    }
    const sekarang = new Date();
    await transaction(async (tx) => {
      const ok = await klaimDal.updateGuarded(
        k.id,
        expectedVersion,
        {
          dataHash: data.hash,
          dataDikirimAt: sekarang,
          // tgl_pulang baru sudah di E-Klaim → klaim pindah ke periode barunya (bila tanggal pulang berubah).
          periodeAt: acuanPeriode(ep, ctx),
          basi: false,
          basiAlasan: null,
          galat: null,
          koderNama: pc.actorNama,
          koderUserId: actor.userId,
          tahap: MUNDUR[tahap] ?? tahap,
        },
        tx,
      );
      if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
      await klaimDal.insertSnapshot(
        { klaimId: k.id, payload: data.snapshot, tarifRs: tarif.ws, invoiceRefs: tarif.invoiceRefs, hash: data.hash, dikirimAt: sekarang, olehNama: pc.actorNama, olehUserId: actor.userId },
        tx,
      );
    });
  });
  return detailDto(await muatKlaim(id), actor);
}

// ── C-A16 tarik dari E-Klaim ────────────────────────────────

const sent = (v: string | null | undefined) => (v ?? "").toLowerCase() === "sent";
const final = (v: string | null | undefined) => (v ?? "").toLowerCase() === "final";

/**
 * Tahap menurut status E-Klaim (`get_claim_data`). Status iDRG/INA-CBG dibaca dari `grouper.response_*.status_cd`
 * (E-Klaim dev 5.10 tidak mengirim `idrg_status_cd`/`inacbg_status_cd` di tingkat atas — teruji 2026-12-04);
 * tingkat atas tetap dibaca lebih dulu untuk versi yang mengirimnya.
 */
function tahapEklaim(d: {
  klaim_status_cd?: string | null;
  idrg_status_cd?: string | null;
  inacbg_status_cd?: string | null;
  kemenkes_dc_status_cd?: string | null;
  bpjs_dc_status_cd?: string | null;
  diagnosa?: string | null;
  procedure?: string | null;
  grouper?: { response_idrg?: HasilIdrgWs | null; response_inacbg?: HasilInacbgWs | null } | null;
}): KlaimTahap {
  if (sent(d.bpjs_dc_status_cd) || sent(d.kemenkes_dc_status_cd)) return "Terkirim";
  if (final(d.klaim_status_cd)) return "Final";
  if (final(d.inacbg_status_cd ?? d.grouper?.response_inacbg?.status_cd)) return "InacbgFinal";
  if (d.grouper?.response_inacbg?.cbg?.code) return "InacbgGrouped";
  if (final(d.idrg_status_cd ?? d.grouper?.response_idrg?.status_cd)) {
    // Koding INA-CBG (`diagnosa`/`procedure`) kosong sebelum import (teruji dev 2026-12-04), terisi sesudahnya —
    // dan TETAP terisi sesudah re-edit iDRG (teruji dev 2026-12-05), jadi `adopsiDariEklaim` menimbangnya lagi.
    const sudahImport = uraiNotasi(d.diagnosa).length > 0 || uraiNotasi(d.procedure).length > 0;
    return sudahImport ? "InacbgKoding" : "IdrgFinal";
  }
  if (d.grouper?.response_idrg?.drg_code) return "IdrgGrouped";
  return "Draft";
}

/** Tahap tempat koding INA-CBG berlaku (sesudah import, sebelum/sesudah final INA-CBG). */
const adaInacbg = (t: KlaimTahap) => indeksTahap(t) >= indeksTahap("InacbgKoding");
const bisaKodingInacbg = (t: KlaimTahap) => t === "InacbgKoding" || t === "InacbgGrouped";

/**
 * `get_claim_data` → adopsi tahap, hasil grouping & status kirim. TANPA kunci SEP: pemanggil sudah memegangnya
 * (tarik manual C-A16, atau sinkron otomatis sesudah galat tahap — EKL-R11). Kembalikan true bila ada yang berubah.
 */
export async function adopsiDariEklaim(k: KlaimRow, pc: KonteksPanggil, actor: Actor): Promise<boolean> {
  let berubah = false;
  const hasil = await panggilTeraudit(pc, METHOD.getClaimData, { nomor_sep: k.noSep });
  if (!hasil.ok) {
    await klaimDal.updateSistem(k.id, { galat: galatDto(hasil.error, METHOD.getClaimData) });
    throw galatKeAppError(hasil.error, METHOD.getClaimData);
  }
  const d = hasil.respons.response.data;
  // Koding INA-CBG yang terisi bukan bukti import SESUDAH final iDRG terakhir: re-edit iDRG di E-Klaim tidak
  // mengosongkannya (teruji dev 2026-12-05). Bila EHIS belum mencatat import, tahan di IdrgFinal — import ulang
  // aman (menimpa koding), grouping INA-CBG di atas koding lama tidak.
  const tahapRemote = tahapEklaim(d);
  const tahapBaru = tahapRemote === "InacbgKoding" && !adaInacbg(tahapDari(k.tahap)) ? "IdrgFinal" : tahapRemote;
  const [runs, koding] = await Promise.all([klaimDal.listGrouping([k.id]), klaimDal.listKoding(k.id)]);
  const sekarang = new Date();
  const terakhir = (s: "idrg" | "inacbg") => runs.filter((r) => r.sistem === s).at(-1);
  const DITARIK = "Ditarik dari E-Klaim";
  const ditarik = { klaimId: k.id, respons: null, olehNama: DITARIK, olehUserId: actor.userId };

  // Koding INA-CBG mengikuti E-Klaim: dicerminkan bila berbeda (pencarian referensi di luar transaksi),
  // dikosongkan bila tahap E-Klaim belum/tidak lagi sampai import (mis. iDRG dibuka kembali di aplikasi E-Klaim).
  const inacbgLama = koding.filter((r) => r.sistem === "inacbg");
  const cermin = adaInacbg(tahapBaru)
    ? samaDenganTersimpan(d, koding)
      ? null
      : await siapkanKodingInacbg(d, koding, { actor, nama: DITARIK, pegawaiId: null })
    : inacbgLama.length > 0
      ? { dx: [], px: [], im: [] }
      : null;
  if (cermin) berubah = true;
  const imSisa = cermin ? cermin.im : inacbgLama.filter((r) => r.imTidakBerlaku).map((r) => r.kode);

  await transaction(async (tx) => {
    if (cermin) {
      await klaimDal.gantiKoding(k.id, "inacbg", "dx", cermin.dx, tx);
      await klaimDal.gantiKoding(k.id, "inacbg", "px", cermin.px, tx);
    }
    const idrg = d.grouper?.response_idrg;
    if (idrg?.drg_code && idrg.drg_code !== terakhir("idrg")?.kodeHasil) {
      berubah = true;
      await klaimDal.insertGrouping({ ...ditarik, ...runIdrgDari({ ...idrg, drg_code: idrg.drg_code }) }, tx);
    }
    const cbg = d.grouper?.response_inacbg;
    if (cbg?.cbg.code && cbg.cbg.code !== terakhir("inacbg")?.kodeHasil) {
      berubah = true;
      await klaimDal.insertGrouping({ ...ditarik, ...runInacbgDari({ ...cbg, cbg: { ...cbg.cbg, code: cbg.cbg.code } }) }, tx);
    }
    if (tahapBaru !== tahapDari(k.tahap)) berubah = true;
    const terkirim = tahapBaru === "Terkirim";
    const lewat = (t: KlaimTahap) => indeksTahap(tahapBaru) >= indeksTahap(t);
    await klaimDal.updateSinkron(
      k.id,
      {
        tahap: tahapBaru,
        lastPulledAt: sekarang,
        // Kode IM yang belum diganti tetap terlihat sesudah tarik (E2101).
        galat: bisaKodingInacbg(tahapBaru) ? galatIm(imSisa, METHOD.getClaimData) : null,
        eklaimPatientId: d.patient_id ?? k.eklaimPatientId,
        eklaimAdmissionId: d.admission_id ?? k.eklaimAdmissionId,
        hospitalAdmissionId: d.hospital_admission_id ?? k.hospitalAdmissionId,
        // Penanda waktu final diisi saat tahap terlampaui; dikosongkan bila E-Klaim sudah dibuka kembali.
        idrgFinalAt: lewat("IdrgFinal") ? (k.idrgFinalAt ?? sekarang) : null,
        inacbgFinalAt: lewat("InacbgFinal") ? (k.inacbgFinalAt ?? sekarang) : null,
        finalAt: lewat("Final") ? (k.finalAt ?? sekarang) : null,
        finalBy: lewat("Final") ? k.finalBy : null,
        ...(terkirim
          ? {
              kirimStatus: "terkirim",
              terkirimKemkesAt: sent(d.kemenkes_dc_status_cd) ? (k.terkirimKemkesAt ?? sekarang) : k.terkirimKemkesAt,
              terkirimBpjsAt: sent(d.bpjs_dc_status_cd) ? (k.terkirimBpjsAt ?? sekarang) : k.terkirimBpjsAt,
              statusBpjs: k.statusBpjs ?? "BelumDiverifikasi",
            }
          : {}),
      },
      tx,
    );
  });
  return berubah;
}

export async function tarikDariEklaim(id: string, actor: Actor): Promise<{ klaim: KlaimDetailDTO; berubah: boolean }> {
  const k = await muatKlaim(id);
  const berubah = await denganKunciSep(k.noSep, async () => adopsiDariEklaim(k, await konteksPanggil(actor, k), actor));
  return { klaim: await detailDto(await muatKlaim(id), actor), berubah };
}

// ── C-A13 kirim individual ──────────────────────────────────

export async function kirimKlaim(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const k = await muatKlaim(id);
  cekVersi(k, expectedVersion);
  if (tahapDari(k.tahap) !== "Final") throw Errors.forbiddenState("Klaim harus final (iDRG, INA-CBG, dan final klaim) sebelum dikirim");
  if (!k.dataHash) throw Errors.forbiddenState("Data klaim belum pernah terkirim ke E-Klaim — kirim ulang data dulu");
  if (k.basi) throw Errors.forbiddenState("Data sumber EHIS berubah sesudah final — buka final klaim lalu kirim ulang data");

  await denganKunciSep(k.noSep, async () => {
    const pc = await konteksPanggil(actor, k);
    const hasil = await panggilTeraudit(pc, METHOD.sendClaimIndividual, { nomor_sep: k.noSep });
    if (!hasil.ok) {
      await klaimDal.updateSistem(k.id, {
        galat: galatDto(hasil.error, METHOD.sendClaimIndividual),
        kirimStatus: hasil.error.jenis === "transport" ? "antre" : "gagal",
        kirimKeterangan: hasil.error.pesan,
      });
      throw galatKeAppError(hasil.error, METHOD.sendClaimIndividual);
    }
    const item = hasil.respons.response?.data.find((r) => (r.SEP ?? r.nomor_sep) === k.noSep) ?? hasil.respons.response?.data[0];
    const kemkes = sent(item?.kemkes_dc_status ?? item?.kemkes_dc_Status);
    const bpjs = sent(item?.bpjs_dc_status ?? item?.bpjs_dc_Status);
    const sekarang = new Date();
    await transaction(async (tx) => {
      const ok = await klaimDal.updateGuarded(
        k.id,
        expectedVersion,
        {
          tahap: kemkes || bpjs ? "Terkirim" : "Final",
          kirimStatus: kemkes && bpjs ? "terkirim" : "antre",
          kirimKeterangan: kemkes && bpjs ? null : "E-Klaim menerima permintaan; sebagian tujuan belum terkirim — tarik data untuk memantau",
          terkirimKemkesAt: kemkes ? sekarang : null,
          terkirimBpjsAt: bpjs ? sekarang : null,
          statusBpjs: bpjs ? "BelumDiverifikasi" : k.statusBpjs,
          galat: null,
        },
        tx,
      );
      if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
      if (bpjs) {
        await klaimDal.insertStatusRiwayat(
          { klaimId: k.id, status: "BelumDiverifikasi", keterangan: "Klaim terkirim ke BPJS", sumber: "ws", tanggal: sekarang, olehNama: pc.actorNama, olehUserId: actor.userId },
          tx,
        );
      }
    });
  });
  return detailDto(await muatKlaim(id), actor);
}

// ── C-A15 status verifikasi BPJS ────────────────────────────

function wajibTerkirim(k: KlaimRow) {
  if (tahapDari(k.tahap) !== "Terkirim") throw Errors.forbiddenState("Status verifikasi BPJS hanya untuk klaim yang sudah terkirim");
}

export async function catatStatusBpjs(id: string, input: CatatStatusBpjsInput, actor: Actor): Promise<KlaimDetailDTO> {
  const k = await muatKlaim(id);
  cekVersi(k, input.expectedVersion);
  wajibTerkirim(k);
  const nama = await resolveActorNama(actor);
  await transaction(async (tx) => {
    const ok = await klaimDal.updateGuarded(k.id, input.expectedVersion, { statusBpjs: input.status }, tx);
    if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
    await klaimDal.insertStatusRiwayat(
      { klaimId: k.id, status: input.status, keterangan: input.keterangan, sumber: "manual", tanggal: new Date(), olehNama: nama, olehUserId: actor.userId },
      tx,
    );
  });
  return detailDto(await muatKlaim(id), actor);
}

/** `get_claim_status` → StatusBpjs. Nama status dari BPJS belum baku — dicocokkan per kata. [verifikasi] */
function statusDariWs(kode: string | null | undefined, nama: string | null | undefined): StatusBpjs | null {
  const n = (nama ?? "").toLowerCase();
  if (n.includes("tidak layak")) return "TidakLayak";
  if (n.includes("dispute") || n.includes("sengketa")) return "Dispute";
  if (n.includes("pending")) return "Pending";
  if (n.includes("bayar")) return "Dibayar";
  if (n.includes("layak")) return "Layak";
  if (n.includes("verifikasi") || n.includes("belum") || kode === "0" || kode === "1") return "BelumDiverifikasi";
  return null;
}

export async function segarkanStatusBpjs(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const k = await muatKlaim(id);
  cekVersi(k, expectedVersion);
  wajibTerkirim(k);
  const pc = await konteksPanggil(actor, k);
  const hasil = await panggilTeraudit(pc, METHOD.getClaimStatus, { nomor_sep: k.noSep });
  if (!hasil.ok) {
    await klaimDal.updateSistem(k.id, { galat: galatDto(hasil.error, METHOD.getClaimStatus) });
    throw galatKeAppError(hasil.error, METHOD.getClaimStatus);
  }
  const d = hasil.respons.response.data;
  const status = statusDariWs(d.kode_status, d.nama_status);
  if (!status) throw Errors.upstream(`Status BPJS "${d.nama_status ?? d.kode_status ?? "-"}" belum dikenali — catat manual`);
  if (status !== k.statusBpjs) {
    await transaction(async (tx) => {
      const ok = await klaimDal.updateGuarded(k.id, expectedVersion, { statusBpjs: status, galat: null }, tx);
      if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
      await klaimDal.insertStatusRiwayat(
        { klaimId: k.id, status, keterangan: d.keterangan ?? d.nama_status ?? null, sumber: "ws", tanggal: new Date(), olehNama: "Web service BPJS", olehUserId: actor.userId },
        tx,
      );
    });
  } else {
    await klaimDal.updateSistem(k.id, { galat: null });
  }
  return detailDto(await muatKlaim(id), actor);
}
