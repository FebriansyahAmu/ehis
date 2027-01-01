import "server-only";

/**
 * Klaim E-Klaim — baca (kandidat C-A01, daftar C-A02, detail C-A04) + buat (C-A03) + hapus (C-A18).
 * Sinkronisasi data/kirim/status ada di klaimSinkronService.
 *
 * Aturan: payload dibangun server dari DB (EKL-R5) · panggilan E-Klaim DI LUAR transaksi DB, hasilnya
 * disimpan sesudahnya (EKL-R4) · tulis per No. SEP berurutan (kunciSep) · `new_claim` idempoten —
 * duplikat (E2003/E2007) diadopsi, bukan galat (EKL-R12) · gerbang kesiapan dihitung ulang di server.
 */

import type { Actor } from "@/lib/auth/actor";
import { decryptPii } from "@/lib/crypto/pii";
import { transaction } from "@/lib/db/prisma";
import { uuidv7 } from "@/lib/db/uuidv7";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import { resolveActorNama } from "@/lib/services/actorName";
import * as auditDal from "@/lib/dal/eklaim/auditDal";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import * as sumberDal from "@/lib/dal/eklaim/sumberDal";
import type {
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KelasHak,
  KesiapanDTO,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  SitbDTO,
  StatusBpjsRiwayatDTO,
} from "@/lib/schemas/eklaim/klaim";
import {
  acuanPeriode,
  episodeDariKlaim,
  episodeDariKunjungan,
  episodeDto,
  faktaKesiapan,
  idsAnggota,
  jenisRawatDari,
  keKandidat,
  kelasHakDari,
  klinisDari,
  kodeTb,
  kodeTbEpisode,
  masukDari,
  muatKonteks,
  pulangDari,
  sampaiAkhirRawat,
  susunEpisode,
  tautanRawat,
  type Episode,
  type KonteksEpisode,
} from "./episodeService";
import { bangunDataKlaim } from "./isianKlaim";
import { hitungKesiapan, tenggatDari } from "./kesiapan";
import { auditDto, groupingDto, indeksTahap, kirimDto, kodingDto, listItemDto, riwayatDto, tahapDari } from "./klaimMapper";
import { galatDto, galatKeAppError, modeKlaim, panggilTeraudit, resolveKoneksi, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { rentangBulanRs } from "./periodeService";
import { hitungTarifRs, type AnggotaTarif } from "./tarifRs";
import { hariRawatRangkaian } from "@/lib/services/segmenRawat";

const BATAS_KANDIDAT = 200;
const BATAS_KLAIM = 300;
/** Daftar satu bulan layanan — jauh lebih besar dari tanpa bulan; ringkasan periode memberi angka pembanding. */
const BATAS_BULAN = 2_000;
/** NIK pengisi untuk membangun TAMPILAN isian — tidak pernah dikirim (hash basi tanpa coder_nik). */
const NIK_TAMPIL = "0000000000000000";
export const ALASAN_BASI = "Data sumber EHIS (kunjungan, SEP, TTV, atau tagihan) berubah sesudah data klaim terakhir dikirim";

/** NIK koder = NIK pegawai akun login (didekripsi di server, tidak pernah ke klien). */
export async function nikKoder(actor: Actor): Promise<string | null> {
  if (!actor.pegawaiId) return null;
  const p = await sumberDal.findPegawaiNikEnc(actor.pegawaiId);
  if (!p?.nikEnc) return null;
  try {
    const nik = decryptPii(p.nikEnc).replace(/\D/g, "");
    return /^\d{16}$/.test(nik) ? nik : null;
  } catch {
    return null;
  }
}

export async function wajibNikKoder(actor: Actor): Promise<string> {
  const nik = await nikKoder(actor);
  if (!nik) throw Errors.validation("Akun Anda belum tertaut ke pegawai ber-NIK — NIK koder wajib untuk E-Klaim (E2005)");
  return nik;
}

/** Anggota episode untuk `tarif_rs`: kelas ruangan per hari rawat (segmen rawat yang sama dengan tagihan akomodasi). */
export function anggotaTarif(ep: Episode, ctx: KonteksEpisode): AnggotaTarif[] {
  const rawatInap = ep.anggota.find(({ k }) => k.unit === "RawatInap")?.k;
  const igd = ep.anggota.find(({ k }) => k.unit === "IGD")?.k;
  const hari = hariRawatRangkaian({ igd: igd && sampaiAkhirRawat(igd, ctx), rawatInap }, ctx.mutasi);
  return ep.anggota.map(({ k }) => ({
    id: k.id,
    kelasKini: k.kelas,
    kelasHari: new Map((hari.get(k.id) ?? []).map((h) => [h.tanggal, h.kelas])),
  }));
}

export async function tdEpisode(ep: Episode) {
  const td = await sumberDal.tdTerakhir(idsAnggota(ep));
  return td?.tdSistolik && td.tdDiastolik ? { sistole: td.tdSistolik, diastole: td.tdDiastolik } : null;
}

// ── C-A01 kandidat ──────────────────────────────────────────

export async function listKandidat(q: KandidatQuery, actor: Actor): Promise<KandidatDTO[]> {
  // `?kunjungan=` (tautan rekam medis) mengalahkan saringan bulan.
  const bulan = q.kunjunganId ? null : (q.bulan ?? null);
  const [eps0, koneksi, nik] = await Promise.all([
    q.kunjunganId
      ? episodeDariKunjungan(q.kunjunganId).then((e) => (e ? [e] : []))
      : bulan
        ? sumberDal.listSepTerbitRentang({ ...rentangBulanRs(bulan), q: q.q, limit: BATAS_BULAN }).then(susunEpisode)
        : sumberDal.listSepTerbit({ q: q.q, limit: BATAS_KANDIDAT }).then(susunEpisode),
    resolveKoneksi(),
    nikKoder(actor),
  ]);
  const terklaim = await klaimDal.listKunjunganTerklaim(eps0.flatMap(idsAnggota));
  let eps = eps0.filter((e) => !idsAnggota(e).some((id) => terklaim.has(id)));
  if (q.jenisRawat && q.jenisRawat !== "semua") eps = eps.filter((e) => jenisRawatDari(e) === q.jenisRawat);
  const ctx = await muatKonteks(eps);
  const hasil = eps
    .map((e) => keKandidat(e, ctx, { nikKoder: Boolean(nik), bulanWajibRme: koneksi.bulanWajibRme }))
    // Superset DAL → saring tepat dengan aturan bulan layanan yang sama dengan tenggat.
    .filter((h) => !bulan || h.tenggat.bulanLayanan === bulan);
  if (q.kesiapan === "siap") return hasil.filter((h) => h.kesiapan.bisaDibuat);
  if (q.kesiapan === "belum") return hasil.filter((h) => !h.kesiapan.bisaDibuat);
  return hasil;
}

// ── C-A02 daftar klaim ──────────────────────────────────────

export async function listKlaim(q: KlaimListQuery): Promise<KlaimListItemDTO[]> {
  const bulan = q.kunjunganId ? null : (q.bulan ?? null);
  const rows = await klaimDal.listHidup(
    bulan
      ? { periode: rentangBulanRs(bulan), limit: BATAS_BULAN }
      : { kunjunganId: q.kunjunganId, limit: BATAS_KLAIM },
  );
  const epMap = await episodeDariKlaim(rows);
  const [ctx, runs] = await Promise.all([muatKonteks([...epMap.values()]), klaimDal.listGrouping(rows.map((r) => r.id))]);
  const runsPer = new Map<string, typeof runs>();
  for (const r of runs) runsPer.set(r.klaimId, [...(runsPer.get(r.klaimId) ?? []), r]);
  const kata = q.q?.trim().toLowerCase();
  return rows
    .filter((r) => epMap.has(r.id))
    .map((r) => listItemDto(r, epMap.get(r.id)!, ctx, runsPer.get(r.id) ?? []))
    .filter((k) => !kata || [k.noSep, k.pasien.nama, k.pasien.noRm, k.dpjp ?? ""].some((v) => v.toLowerCase().includes(kata)));
}

// ── C-A04 detail ────────────────────────────────────────────

export async function muatKlaim(id: string): Promise<KlaimRow> {
  const k = await klaimDal.findById(id);
  if (!k) throw Errors.notFound("Klaim tidak ditemukan");
  return k;
}

export async function episodeKlaim(k: KlaimRow): Promise<Episode> {
  const ep = (await episodeDariKlaim([k])).get(k.id);
  if (!ep) throw Errors.notFound("Kunjungan atau SEP sumber klaim tidak ditemukan");
  return ep;
}

/** Detail klaim lengkap; menghitung ulang isian & tarif dari sumber terkini untuk deteksi basi. */
export async function detailDto(k: KlaimRow, actor: Actor): Promise<KlaimDetailDTO> {
  const ep = await episodeKlaim(k);
  const [ctx, runs, koding, riwayat, audit, koneksi, nik, td, actorNama] = await Promise.all([
    muatKonteks([ep]),
    klaimDal.listGrouping([k.id]),
    klaimDal.listKoding(k.id),
    klaimDal.listStatusRiwayat(k.id),
    auditDal.listByKlaim(k.id),
    resolveKoneksi(),
    nikKoder(actor),
    tdEpisode(ep),
    resolveActorNama(actor),
  ]);
  const tarif = await hitungTarifRs(anggotaTarif(ep, ctx), ctx);
  const data = bangunDataKlaim(ep, ctx, tarif, { coderNik: NIK_TAMPIL, koderNama: k.koderNama ?? actorNama, kodeTarif: koneksi.kodeTarif, td });

  // Deteksi basi (EKL-FR-B8): isian sumber kini ≠ isian yang terakhir dikirim.
  let { basi, basiAlasan } = k;
  if (k.dataHash && tahapDari(k.tahap) !== "Terkirim") {
    const beda = data.hash !== k.dataHash;
    if (beda !== k.basi) {
      basi = beda;
      basiAlasan = beda ? ALASAN_BASI : null;
      await klaimDal.updateSistem(k.id, { basi, basiAlasan });
    }
  }

  const tenggat = tenggatDari(pulangDari(ep, ctx), masukDari(ep));
  const sitb = sitbDari(k, kodeTbEpisode(ep, ctx), koding);
  const kesiapan = hitungKesiapan(
    faktaKesiapan(ep, ctx, { nikKoder: Boolean(nik), untariffed: tarif.untariffed, tb: sitb.berlaku, sitbValid: sitb.nomor !== null, kodeProsedur: kodePxKlaim(koding) }),
    tenggat.bulanLayanan,
    koneksi.bulanWajibRme,
    tautanRawat(ep),
  );
  const item = listItemDto({ ...k, basi, basiAlasan }, ep, ctx, runs);
  const kelasHak: KelasHak = k.kelasHak === "1" || k.kelasHak === "2" || k.kelasHak === "3" ? k.kelasHak : kelasHakDari(ep);
  return {
    ...item,
    tarifRsBruto: tarif.dto.totalBruto,
    episode: episodeDto(ep, ctx),
    kelasHak,
    kesiapan,
    dataKlaim: data.isian,
    tarifRs: tarif.dto,
    klinis: klinisDari(ep, ctx),
    koding: koding.map(kodingDto),
    grouping: runs.map(groupingDto),
    statusBpjsRiwayat: riwayat.map(riwayatDto).filter((r): r is StatusBpjsRiwayatDTO => r !== null),
    audit: audit.map(auditDto),
    kirim: kirimDto(k),
    sitb,
    lastPulledAt: k.lastPulledAt?.toISOString() ?? null,
  };
}

/**
 * Kode prosedur untuk pra-cek ventilator (96.71/96.72): koding klaim bila koder sudah mulai mengoding (iDRG lebih
 * dulu — INA-CBG hasil import); belum ada koding sama sekali → undefined = prosedur klinis episode.
 */
export function kodePxKlaim(koding: readonly { sistem: string; jenis: string; kode: string }[]): string[] | undefined {
  if (koding.length === 0) return undefined;
  const px = (sistem: string) => koding.filter((r) => r.jenis === "px" && r.sistem === sistem).map((r) => r.kode);
  const idrg = px("idrg");
  return idrg.length > 0 ? idrg : px("inacbg");
}

/**
 * C-A20 — status SITB klaim. Kode TB dari koding klaim (diagnosa iDRG/INA-CBG) LEBIH DULU, lalu diagnosa klinis
 * episode: E-Klaim menilai E2066 dari koding, sedangkan diagnosa klinis TB tetap mewajibkan pelaporan SITB walau
 * koder belum mengodekannya.
 */
export function sitbDari(k: KlaimRow, kodeKlinis: string[], koding: readonly { jenis: string; kode: string }[]): SitbDTO {
  const kode = [...new Set([...koding.filter((r) => r.jenis === "dx" && kodeTb(r.kode)).map((r) => r.kode), ...kodeKlinis])];
  return {
    berlaku: kode.length > 0,
    kodeTb: kode,
    nomor: k.sitbNomor,
    validAt: k.sitbValidAt?.toISOString() ?? null,
    validOleh: k.sitbValidBy,
  };
}

/** C-A20 — status SITB dari sumber terkini tanpa memuat tarif/isian (dipakai sitbService di dalam kunci SEP). */
export async function sitbKini(k: KlaimRow): Promise<SitbDTO> {
  const ep = await episodeKlaim(k);
  const [diagnosa, koding] = await Promise.all([sumberDal.listDiagnosa(idsAnggota(ep)), klaimDal.listKoding(k.id)]);
  return sitbDari(k, [...new Set(diagnosa.filter((d) => kodeTb(d.kodeIcd10)).map((d) => d.kodeIcd10))], koding);
}

export async function getKlaim(id: string, actor: Actor): Promise<KlaimDetailDTO> {
  return detailDto(await muatKlaim(id), actor);
}

/**
 * Gerbang final klaim dari sumber TERKINI (EKL-R14): kesiapan + hash isian dihitung ulang di server, tidak
 * memercayai kesiapan yang tampil di layar atau penanda `basi` yang terakhir disimpan. NIK koder dianggap ada
 * — pemanggil sudah mewajibkannya (`claim_final` mengirim `coder_nik`).
 */
export async function gerbangKini(k: KlaimRow): Promise<{ kesiapan: KesiapanDTO; hash: string }> {
  const ep = await episodeKlaim(k);
  const [ctx, koneksi, td, koding] = await Promise.all([muatKonteks([ep]), resolveKoneksi(), tdEpisode(ep), klaimDal.listKoding(k.id)]);
  const tarif = await hitungTarifRs(anggotaTarif(ep, ctx), ctx);
  const data = bangunDataKlaim(ep, ctx, tarif, { coderNik: NIK_TAMPIL, koderNama: k.koderNama ?? "", kodeTarif: koneksi.kodeTarif, td });
  const tenggat = tenggatDari(pulangDari(ep, ctx), masukDari(ep));
  const sitb = sitbDari(k, kodeTbEpisode(ep, ctx), koding);
  const kesiapan = hitungKesiapan(
    faktaKesiapan(ep, ctx, { nikKoder: true, untariffed: tarif.untariffed, tb: sitb.berlaku, sitbValid: sitb.nomor !== null, kodeProsedur: kodePxKlaim(koding) }),
    tenggat.bulanLayanan,
    koneksi.bulanWajibRme,
    tautanRawat(ep),
  );
  return { kesiapan, hash: data.hash };
}

// ── C-A03 buat klaim ────────────────────────────────────────

const teksAtauNull = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));

export async function buatKlaim(kunjunganId: string, actor: Actor): Promise<KlaimDetailDTO> {
  const ep = await episodeDariKunjungan(kunjunganId);
  if (!ep?.sep.noSep) throw Errors.notFound("Kunjungan tidak punya SEP JKN terbit yang bisa diklaim");
  const noSep = ep.sep.noSep;

  const id = await denganKunciSep(noSep, async () => {
    const terklaim = await klaimDal.listKunjunganTerklaim(idsAnggota(ep));
    if (terklaim.size > 0) throw Errors.conflict("Episode ini sudah punya klaim — buka dari tab Klaim");

    const [ctx, koneksi, nik, actorNama, td] = await Promise.all([
      muatKonteks([ep]),
      resolveKoneksi(),
      wajibNikKoder(actor),
      resolveActorNama(actor),
      tdEpisode(ep),
    ]);
    const tarif = await hitungTarifRs(anggotaTarif(ep, ctx), ctx);
    const masuk = masukDari(ep);
    const tenggat = tenggatDari(pulangDari(ep, ctx), masuk);
    const kesiapan = hitungKesiapan(
      faktaKesiapan(ep, ctx, { nikKoder: true, untariffed: tarif.untariffed }),
      tenggat.bulanLayanan,
      koneksi.bulanWajibRme,
      tautanRawat(ep),
    );
    if (!kesiapan.bisaDibuat) {
      const kurang = kesiapan.syarat.filter((s) => s.menghalangi === "buat_klaim" && s.status !== "lolos");
      throw new AppError("FORBIDDEN_STATE", `Klaim belum bisa dibuat: ${kurang.map((s) => s.keterangan).join("; ")}`, { kesiapan });
    }

    const data = bangunDataKlaim(ep, ctx, tarif, { coderNik: nik, koderNama: actorNama, kodeTarif: koneksi.kodeTarif, td });
    const klaimId = uuidv7();
    const pc: KonteksPanggil = { actor, actorNama, klaimId, noSep, klaimMode: koneksi.mode };

    // 1) new_claim — duplikat = klaim sudah ada di E-Klaim (mis. dibuat manual) → adopsi, HANYA bila milik
    //    pasien yang sama. E-Klaim dev (teruji 2026-12-04): E2007 "Duplikasi nomor SEP", `duplicate` =
    //    [{nama_pasien, nomor_rm, tgl_masuk}] TANPA id → id & No. RM dibaca dari get_claim_data.
    let idEklaim: { patient: string | null; admission: string | null; hospital: string | null };
    const nc = await panggilTeraudit(pc, METHOD.newClaim, data.newClaim, {}, koneksi);
    if (nc.ok) {
      const r = nc.respons.response;
      idEklaim = { patient: r.patient_id, admission: r.admission_id, hospital: r.hospital_admission_id };
    } else if (nc.error.jenis === "bisnis" && nc.error.kelas === "duplikat") {
      const gc = await panggilTeraudit(pc, METHOD.getClaimData, { nomor_sep: noSep }, {}, koneksi);
      const ada = gc.ok ? gc.respons.response.data : null;
      const dup = (nc.error.duplikat?.[0] ?? {}) as Record<string, unknown>;
      const rmAda = teksAtauNull(ada?.nomor_rm) ?? teksAtauNull(dup.nomor_rm);
      if (rmAda && rmAda !== data.newClaim.nomor_rm) {
        throw Errors.conflict("No. SEP ini sudah dipakai klaim pasien lain di E-Klaim — periksa SEP sebelum membuat klaim");
      }
      idEklaim = { patient: teksAtauNull(ada?.patient_id), admission: teksAtauNull(ada?.admission_id), hospital: teksAtauNull(ada?.hospital_admission_id) };
    } else {
      throw galatKeAppError(nc.error, METHOD.newClaim);
    }

    // 2) set_claim_data — gagal tidak membatalkan klaim (sudah ada di E-Klaim); galat disimpan.
    const sc = await panggilTeraudit(pc, METHOD.setClaimData, data.setClaimData, { nomor_sep: noSep }, koneksi);
    const sekarang = new Date();

    // 3) Simpan salinan di EHIS.
    await transaction(async (tx) => {
      await klaimDal.create(
        {
          id: klaimId,
          noSep,
          kunjunganUtamaId: ep.utama.id,
          patientId: ep.utama.patientId,
          jenisRawat: jenisRawatDari(ep),
          kelasHak: kelasHakDari(ep),
          mode: koneksi.mode,
          periodeAt: acuanPeriode(ep, ctx),
          eklaimPatientId: idEklaim.patient,
          eklaimAdmissionId: idEklaim.admission,
          hospitalAdmissionId: idEklaim.hospital,
          createdBy: actorNama,
          authorUserId: actor.userId,
          koderNama: actorNama,
          koderUserId: actor.userId,
        },
        ep.anggota.map((a) => ({ kunjunganId: a.k.id, peran: a.peran })),
        tx,
      );
      if (sc.ok) {
        await klaimDal.updateSistem(klaimId, { dataHash: data.hash, dataDikirimAt: sekarang }, tx);
        await klaimDal.insertSnapshot(
          { klaimId, payload: data.snapshot, tarifRs: tarif.ws, invoiceRefs: tarif.invoiceRefs, hash: data.hash, dikirimAt: sekarang, olehNama: actorNama, olehUserId: actor.userId },
          tx,
        );
      } else {
        await klaimDal.updateSistem(klaimId, { galat: galatDto(sc.error, METHOD.setClaimData) }, tx);
      }
    });
    return klaimId;
  });

  return detailDto(await muatKlaim(id), actor);
}

// ── C-A18 hapus ─────────────────────────────────────────────

export async function hapusKlaim(id: string, input: HapusKlaimInput, actor: Actor): Promise<void> {
  const k = await muatKlaim(id);
  if (k.version !== input.expectedVersion) throw Errors.conflictVersion();
  const mode = modeKlaim(k.mode);
  const koneksi = await resolveKoneksi();
  // Klaim tiruan tidak pernah ada di E-Klaim nyata → dihapus di EHIS saja, tahap apa pun (re-edit pun ditolak
  // penjaga mode, jadi syarat Draft tidak bisa dipenuhi). Klaim dev ⇄ prod tetap lewat panggilTeraudit (ditolak).
  const tiruanSaja = mode === "mock" && koneksi.mode !== "mock";
  if (!tiruanSaja && indeksTahap(tahapDari(k.tahap)) > indeksTahap("Draft")) {
    throw Errors.forbiddenState("Hanya klaim tahap Draft yang bisa dihapus — buka kunci (re-edit) grouping dulu");
  }
  await denganKunciSep(k.noSep, async () => {
    const actorNama = await resolveActorNama(actor);
    if (!tiruanSaja) {
      const nik = await wajibNikKoder(actor);
      const pc: KonteksPanggil = { actor, actorNama, klaimId: k.id, noSep: k.noSep, klaimMode: mode };
      const hasil = await panggilTeraudit(pc, METHOD.deleteClaim, { nomor_sep: k.noSep, coder_nik: nik }, {}, koneksi);
      if (!hasil.ok) {
        await klaimDal.updateSistem(k.id, { galat: galatDto(hasil.error, METHOD.deleteClaim) });
        throw galatKeAppError(hasil.error, METHOD.deleteClaim);
      }
    }
    const alasan = tiruanSaja ? `${input.alasan} [klaim tiruan — dihapus di EHIS saja]` : input.alasan;
    const ok = await klaimDal.softDelete(k.id, input.expectedVersion, alasan, actorNama);
    if (!ok) throw Errors.conflictVersion();
  });
}
