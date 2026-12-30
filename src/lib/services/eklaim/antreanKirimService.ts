import "server-only";

/**
 * Antrean kirim klaim E-Klaim (EG-33) — C-A13 kirim individual, C-A14 kirim kolektif, C-A25 konsol antrean.
 *
 * Semua pengiriman lewat entri `eklaim.kirim_antrean` (satu entri aktif per klaim). Kirim individual membuat
 * entri lalu langsung memprosesnya di dalam permintaan pengguna; gagal transport / E2029 → entri menunggu
 * dengan jeda bertambah dan diulang oleh runner (`instrumentation.ts`, EKLAIM_ANTREAN_INTERVAL_MS) atau tombol
 * "Proses sekarang". Kirim kolektif hanya membuat entri; diproses sesudah jawaban (after()).
 *
 * Kirim kolektif memakai `send_claim_individual` per SEP, BUKAN `send_claim` per rentang tanggal (C-M22):
 * `send_claim` mengirim SEMUA klaim final di E-Klaim pada rentang itu — termasuk yang di EHIS basi, belum
 * dicatat, atau dibuat di luar EHIS — dan jawabannya tidak bisa dipetakan ke entri yang gagal satu per satu.
 *
 * Panggilan E-Klaim di luar transaksi DB, di dalam kunci SEP (EKL-R4). Sebelum mengulang sesudah jawaban
 * hilang/sebagian, status kirim dibaca dulu lewat `get_claim_data` agar tidak terjadi kirim ganda.
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import { statusSirkuit } from "@/lib/eklaim/server/circuit";
import { resolveActorNama } from "@/lib/services/actorName";
import { rsDayKey } from "@/lib/time/rsTime";
import * as antreanDal from "@/lib/dal/eklaim/antreanDal";
import type { AntreanRow, AntreanDenganKlaim } from "@/lib/dal/eklaim/antreanDal";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type {
  AntreanKirimDTO,
  AntreanKirimItemDTO,
  GalatEklaimDTO,
  KirimKolektifHasilDTO,
  KlaimDetailDTO,
  StatusAntreanKirim,
} from "@/lib/schemas/eklaim/klaim";
import {
  MAKS_PERCOBAAN,
  STATUS_ANTREAN,
  intervalAntreanMs,
  keputusanGalat,
  keputusanTerkirim,
  kirimStatusDari,
  type Keputusan,
} from "./antreanKebijakan";
import { tahapDari } from "./klaimMapper";
import { galatDto, galatKeAppError, modeKlaim, panggilTeraudit, resolveKoneksi, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { detailDto, muatKlaim } from "./klaimService";

const MACET_MS = 10 * 60_000;
const SEHARI_MS = 24 * 60 * 60_000;

/** Aktor proses latar — hanya untuk audit panggilan (kolom teks); kolom uuid memakai peminta entri. */
const SISTEM: Actor = {
  userId: "system:eklaim-antrean",
  pegawaiId: "",
  roles: ["system"],
  permissions: new Set(),
  unitIds: [],
  careUnits: [],
  areaKerja: [],
  isGlobal: true,
  isSuperuser: false,
};
const NAMA_SISTEM = "Antrean kirim E-Klaim";

const sent = (v: string | null | undefined) => (v ?? "").toLowerCase() === "sent";
const final = (v: string | null | undefined) => (v ?? "").toLowerCase() === "final";

interface HasilEntri {
  status: StatusAntreanKirim;
  hentikanTick: boolean;
  /** Galat E-Klaim percobaan ini (untuk dilempar ke pengguna pada kirim individual). */
  galat: EklaimError | null;
  method: string | null;
  keterangan?: string;
}

interface Pelaku {
  actor: Actor;
  nama: string;
}

// ── Proses satu entri ───────────────────────────────────────

/** Tandai klaim terkirim (lengkap atau sebagian) dari status pusat data. */
async function catatTerkirim(k: KlaimRow, tujuan: { kemkes: boolean; bpjs: boolean }, lengkap: boolean, keterangan: string | null, entri: AntreanRow, pelaku: Pelaku) {
  const sekarang = new Date();
  const bpjsBaru = tujuan.bpjs && !k.terkirimBpjsAt;
  await transaction(async (tx) => {
    await klaimDal.updateSinkron(
      k.id,
      {
        tahap: tujuan.kemkes || tujuan.bpjs ? "Terkirim" : "Final",
        kirimStatus: lengkap ? "terkirim" : "antre",
        kirimKeterangan: keterangan,
        terkirimKemkesAt: tujuan.kemkes ? (k.terkirimKemkesAt ?? sekarang) : k.terkirimKemkesAt,
        terkirimBpjsAt: tujuan.bpjs ? (k.terkirimBpjsAt ?? sekarang) : k.terkirimBpjsAt,
        statusBpjs: tujuan.bpjs ? (k.statusBpjs ?? "BelumDiverifikasi") : k.statusBpjs,
        galat: null,
      },
      tx,
    );
    if (bpjsBaru) {
      await klaimDal.insertStatusRiwayat(
        {
          klaimId: k.id,
          status: "BelumDiverifikasi",
          keterangan: "Klaim terkirim ke BPJS",
          sumber: "ws",
          tanggal: sekarang,
          olehNama: pelaku.nama,
          olehUserId: pelaku.actor === SISTEM ? entri.dimintaOlehUserId : pelaku.actor.userId,
        },
        tx,
      );
    }
  });
}

async function selesaiBerhasil(entri: AntreanRow, keterangan: string | null) {
  await antreanDal.ubah(entri.id, ["diproses"], { status: "berhasil", selesaiAt: new Date(), keterangan, galat: null, perluCek: false });
}

async function terapkan(entri: AntreanRow, k: KlaimRow, kp: Keputusan, galat: GalatEklaimDTO | null): Promise<StatusAntreanKirim> {
  const kini = Date.now();
  const jadwal = kp.jedaMs !== null ? new Date(kini + kp.jedaMs) : undefined;
  await antreanDal.ubah(entri.id, ["diproses"], {
    status: kp.status,
    percobaan: kp.percobaan,
    perluCek: kp.perluCek,
    ...(jadwal ? { jadwalAt: jadwal } : {}),
    selesaiAt: kp.status === "menunggu" ? null : new Date(),
    galat,
    keterangan: kp.keterangan,
  });
  await klaimDal.updateSistem(k.id, {
    kirimStatus: kirimStatusDari(kp.status),
    kirimKeterangan: kp.keterangan,
    // Menunggu = diulang otomatis, bukan tindakan koder → galat tidak ditampilkan di klaim.
    galat: kp.status === "menunggu" ? null : galat,
  });
  return kp.status;
}

/** Berhenti tanpa memanggil E-Klaim (klaim dihapus / tidak lagi final / basi). */
async function hentikan(entri: AntreanRow, status: "gagal" | "dibatalkan", keterangan: string, k: KlaimRow | null): Promise<HasilEntri> {
  await antreanDal.ubah(entri.id, ["diproses"], { status, selesaiAt: new Date(), keterangan });
  if (k && tahapDari(k.tahap) === "Final") await klaimDal.updateSistem(k.id, { kirimStatus: status === "gagal" ? "gagal" : "belum", kirimKeterangan: keterangan });
  return { status, hentikanTick: false, galat: null, method: null, keterangan };
}

async function prosesDiambil(entri: AntreanRow, pelaku: Pelaku): Promise<HasilEntri> {
  const k = await klaimDal.findById(entri.klaimId);
  if (!k || k.deletedAt) return hentikan(entri, "dibatalkan", "Klaim sudah dihapus", null);
  const tahap = tahapDari(k.tahap);
  if (tahap === "Terkirim" && k.terkirimKemkesAt && k.terkirimBpjsAt) {
    await selesaiBerhasil(entri, "Sudah terkirim ke pusat data");
    return { status: "berhasil", hentikanTick: false, galat: null, method: null };
  }
  if (tahap !== "Final" && tahap !== "Terkirim") {
    return hentikan(entri, "gagal", "Klaim tidak lagi final di EHIS — final klaim lagi sebelum dikirim", k);
  }
  if (tahap === "Final" && k.basi) {
    return hentikan(entri, "gagal", "Data sumber EHIS berubah sesudah final — buka final klaim lalu kirim ulang data", k);
  }

  return denganKunciSep(k.noSep, async () => {
    const pc: KonteksPanggil = { actor: pelaku.actor, actorNama: pelaku.nama, klaimId: k.id, noSep: k.noSep, klaimMode: modeKlaim(k.mode) };
    const koneksi = await resolveKoneksi();

    // Jawaban sebelumnya hilang / sebagian → baca status kirim di E-Klaim dulu (anti kirim ganda).
    if (entri.perluCek) {
      const cek = await panggilTeraudit(pc, METHOD.getClaimData, { nomor_sep: k.noSep }, {}, koneksi);
      if (!cek.ok) {
        const kp = keputusanGalat(cek.error, entri.percobaan);
        const st = await terapkan(entri, k, kp, galatDto(cek.error, METHOD.getClaimData));
        return { status: st, hentikanTick: kp.hentikanTick, galat: cek.error, method: METHOD.getClaimData };
      }
      const d = cek.respons.response.data;
      const tujuan = { kemkes: sent(d.kemenkes_dc_status_cd), bpjs: sent(d.bpjs_dc_status_cd) };
      if (tujuan.kemkes && tujuan.bpjs) {
        await catatTerkirim(k, tujuan, true, null, entri, pelaku);
        await selesaiBerhasil(entri, "Ternyata sudah terkirim (dicek lewat data klaim E-Klaim)");
        return { status: "berhasil", hentikanTick: false, galat: null, method: null };
      }
      if (!final(d.klaim_status_cd) && !tujuan.kemkes && !tujuan.bpjs) {
        return hentikan(entri, "gagal", "Klaim tidak lagi final di E-Klaim (dibuka kembali di aplikasi E-Klaim) — tarik data dari E-Klaim", k);
      }
    }

    const hasil = await panggilTeraudit(pc, METHOD.sendClaimIndividual, { nomor_sep: k.noSep }, {}, koneksi);
    if (!hasil.ok) {
      const kp = keputusanGalat(hasil.error, entri.percobaan);
      const st = await terapkan(entri, k, kp, galatDto(hasil.error, METHOD.sendClaimIndividual));
      return { status: st, hentikanTick: kp.hentikanTick, galat: hasil.error, method: METHOD.sendClaimIndividual };
    }
    const item = hasil.respons.response?.data.find((r) => (r.SEP ?? r.nomor_sep) === k.noSep) ?? hasil.respons.response?.data[0];
    const tujuan = { kemkes: sent(item?.kemkes_dc_status ?? item?.kemkes_dc_Status), bpjs: sent(item?.bpjs_dc_status ?? item?.bpjs_dc_Status) };
    const kp = keputusanTerkirim(tujuan, entri.percobaan);
    if (!kp) {
      await catatTerkirim(k, tujuan, true, null, entri, pelaku);
      await selesaiBerhasil(entri, null);
      return { status: "berhasil", hentikanTick: false, galat: null, method: null };
    }
    await catatTerkirim(k, tujuan, false, kp.keterangan, entri, pelaku);
    const st = await terapkan(entri, { ...k, tahap: tujuan.kemkes || tujuan.bpjs ? "Terkirim" : k.tahap }, kp, null);
    return { status: st, hentikanTick: false, galat: null, method: null };
  });
}

/** Ambil lalu proses satu entri. null = sudah diambil proses lain / tidak menunggu. */
async function prosesEntri(id: string, pelaku: Pelaku, opts: { abaikanJadwal?: boolean } = {}): Promise<HasilEntri | null> {
  const entri = await antreanDal.ambil(id, opts);
  if (!entri) return null;
  try {
    return await prosesDiambil(entri, pelaku);
  } catch (e) {
    // Galat tak terduga (DB, bug) → entri kembali menunggu (dicek dulu) agar tidak hilang.
    const kp = keputusanGalat({ jenis: "transport", kode: "SERVER", kelas: "transport", pesan: "Galat EHIS saat mengirim" }, entri.percobaan);
    await antreanDal.ubah(entri.id, ["diproses"], {
      status: kp.status,
      percobaan: kp.percobaan,
      perluCek: true,
      ...(kp.jedaMs !== null ? { jadwalAt: new Date(Date.now() + kp.jedaMs) } : {}),
      keterangan: `Galat EHIS saat mengirim: ${(e as Error).message?.slice(0, 200) ?? "-"}`,
    });
    throw e;
  }
}

// ── Runner (tick) ───────────────────────────────────────────

export interface TickAntrean {
  diproses: number;
  berhasil: number;
  diulang: number;
  ditahan: number;
  gagal: number;
  dipulihkan: number;
  dihentikan: boolean;
}

const g = globalThis as unknown as { __ehisEklaimAntreanTick?: boolean };

/** Proses entri jatuh tempo, berurutan. Satu tick sekaligus per proses (runner + tombol tidak bertumpuk). */
export async function prosesJatuhTempo(limit = 20): Promise<TickAntrean> {
  const out: TickAntrean = { diproses: 0, berhasil: 0, diulang: 0, ditahan: 0, gagal: 0, dipulihkan: 0, dihentikan: false };
  if (g.__ehisEklaimAntreanTick) return out;
  g.__ehisEklaimAntreanTick = true;
  try {
    out.dipulihkan = await antreanDal.pulihkanMacet(new Date(Date.now() - MACET_MS));
    const due = await antreanDal.listJatuhTempo(limit);
    for (const { id } of due) {
      let h: HasilEntri | null;
      try {
        h = await prosesEntri(id, { actor: SISTEM, nama: NAMA_SISTEM });
      } catch (e) {
        console.error("[eklaim-antrean] entri gagal diproses", id, (e as Error).message);
        continue;
      }
      if (!h) continue;
      out.diproses++;
      if (h.status === "berhasil") out.berhasil++;
      else if (h.status === "menunggu") out.diulang++;
      else if (h.status === "ditahan") out.ditahan++;
      else if (h.status === "gagal") out.gagal++;
      if (h.hentikanTick) {
        out.dihentikan = true;
        break;
      }
    }
    return out;
  } finally {
    g.__ehisEklaimAntreanTick = false;
  }
}

// ── C-A13 kirim individual ──────────────────────────────────

const pelakuDari = async (actor: Actor): Promise<Pelaku> => ({ actor, nama: await resolveActorNama(actor) });

function lempar(h: HasilEntri): void {
  if ((h.status === "gagal" || h.status === "ditahan") && h.galat && h.method) throw galatKeAppError(h.galat, h.method);
}

export async function kirimIndividual(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const k = await muatKlaim(id);
  if (k.version !== expectedVersion) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
  if (tahapDari(k.tahap) !== "Final") throw Errors.forbiddenState("Klaim harus final (iDRG, INA-CBG, dan final klaim) sebelum dikirim");
  if (!k.dataHash) throw Errors.forbiddenState("Data klaim belum pernah terkirim ke E-Klaim — kirim ulang data dulu");
  if (k.basi) throw Errors.forbiddenState("Data sumber EHIS berubah sesudah final — buka final klaim lalu kirim ulang data");

  const pelaku = await pelakuDari(actor);
  let entri = await antreanDal.findAktifByKlaim(k.id);
  if (entri?.status === "diproses") throw Errors.conflict("Klaim ini sedang dikirim oleh antrean — tunggu sebentar lalu muat ulang");
  // Sudah menunggu di antrean → "Kirim" = proses sekarang (tanpa menunggu jadwal).
  entri ??= await antreanDal.create({ klaimId: k.id, asal: "individual", dimintaOleh: pelaku.nama, dimintaOlehUserId: actor.userId });
  if (!entri) throw Errors.conflict("Klaim ini baru saja dimasukkan ke antrean oleh pengguna lain — muat ulang");

  const h = await prosesEntri(entri.id, pelaku, { abaikanJadwal: true });
  if (!h) throw Errors.conflict("Klaim ini sedang dikirim oleh antrean — tunggu sebentar lalu muat ulang");
  lempar(h);
  if (h.status === "gagal" || h.status === "dibatalkan") {
    throw Errors.forbiddenState(h.keterangan ?? "Klaim tidak bisa dikirim — lihat keterangan di antrean kirim");
  }
  return detailDto(await muatKlaim(id), actor);
}

// ── C-A14 kirim kolektif ────────────────────────────────────

export async function kirimKolektif(klaimIds: string[], actor: Actor): Promise<KirimKolektifHasilDTO> {
  const unik = [...new Set(klaimIds)];
  const [rows, berantrean, koneksi, nama] = await Promise.all([
    antreanDal.listKlaimByIds(unik),
    antreanDal.klaimBerantrean(unik),
    resolveKoneksi(),
    resolveActorNama(actor),
  ]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const hasil: KirimKolektifHasilDTO = { dimasukkan: 0, dilewati: [] };
  const lewati = (klaimId: string, noSep: string | null, alasan: string) => hasil.dilewati.push({ klaimId, noSep, alasan });

  for (const id of unik) {
    const k = byId.get(id);
    if (!k) lewati(id, null, "Klaim tidak ditemukan atau sudah dihapus");
    else if (tahapDari(k.tahap) !== "Final") lewati(id, k.noSep, tahapDari(k.tahap) === "Terkirim" ? "Sudah terkirim" : "Belum final klaim");
    else if (!k.dataHash) lewati(id, k.noSep, "Data klaim belum pernah dikirim ke E-Klaim");
    else if (k.basi) lewati(id, k.noSep, "Data sumber EHIS berubah sesudah final — buka final lalu kirim ulang data");
    else if (modeKlaim(k.mode) !== koneksi.mode) lewati(id, k.noSep, "Klaim dibuat di instance E-Klaim lain (mode konektor berbeda)");
    else if (berantrean.has(id)) lewati(id, k.noSep, "Sudah ada di antrean kirim");
    else {
      const e = await antreanDal.create({ klaimId: id, asal: "kolektif", dimintaOleh: nama, dimintaOlehUserId: actor.userId });
      if (!e) {
        lewati(id, k.noSep, "Sudah ada di antrean kirim");
        continue;
      }
      await klaimDal.updateSistem(id, { kirimStatus: "antre", kirimKeterangan: "Menunggu giliran di antrean kirim" });
      hasil.dimasukkan++;
    }
  }
  return hasil;
}

// ── C-A25 konsol antrean ────────────────────────────────────

const bulanDari = (d: Date | null) => (d ? rsDayKey(d).slice(0, 7) : null);
const statusDari = (v: string): StatusAntreanKirim => ((STATUS_ANTREAN as readonly string[]).includes(v) ? (v as StatusAntreanKirim) : "menunggu");

function galatEntri(v: unknown): GalatEklaimDTO | null {
  if (!v || typeof v !== "object") return null;
  const g = v as Partial<GalatEklaimDTO>;
  return typeof g.kode === "string" && typeof g.pesan === "string" ? (g as GalatEklaimDTO) : null;
}

function itemDto(e: AntreanDenganKlaim, pasien: Map<string, { nama: string; noRm: string }>): AntreanKirimItemDTO {
  const status = statusDari(e.status);
  return {
    id: e.id,
    klaimId: e.klaimId,
    noSep: e.klaim.noSep,
    pasien: e.klaim.deletedAt ? null : (pasien.get(e.klaim.patientId) ?? null),
    jenisRawat: e.klaim.jenisRawat === "RI" ? "RI" : "RJ",
    bulan: bulanDari(e.klaim.periodeAt),
    asal: e.asal === "kolektif" ? "kolektif" : "individual",
    status,
    percobaan: e.percobaan,
    maksPercobaan: MAKS_PERCOBAAN,
    jadwalAt: status === "menunggu" ? e.jadwalAt.toISOString() : null,
    selesaiAt: e.selesaiAt?.toISOString() ?? null,
    galat: galatEntri(e.galat),
    keterangan: e.keterangan,
    dimintaOleh: e.dimintaOleh,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

export async function getAntrean(): Promise<AntreanKirimDTO> {
  const sejak = new Date(Date.now() - SEHARI_MS);
  const [rows, jumlahRaw, koneksi] = await Promise.all([antreanDal.list({ selesaiSejak: sejak, limit: 200 }), antreanDal.hitung(sejak), resolveKoneksi()]);
  const pasienRows = await antreanDal.listPasien([...new Set(rows.map((r) => r.klaim.patientId))]);
  const pasien = new Map(pasienRows.map((p) => [p.id, { nama: p.nama, noRm: p.noRm }]));
  const jumlah = Object.fromEntries(STATUS_ANTREAN.map((s) => [s, jumlahRaw[s] ?? 0])) as Record<StatusAntreanKirim, number>;
  const target = koneksi.mode === "mock" ? "mock" : (koneksi.baseUrl ?? "-");
  return {
    jumlah,
    items: rows.map((r) => itemDto(r, pasien)),
    runnerAktif: intervalAntreanMs() > 0,
    sirkuitTerbuka: statusSirkuit(target) === "terbuka",
  };
}

/** Kirim ulang entri ditahan/gagal sekarang (percobaan dihitung dari nol). */
export async function ulangEntri(id: string, actor: Actor): Promise<AntreanKirimDTO> {
  const e = await antreanDal.findById(id);
  if (!e) throw Errors.notFound("Entri antrean tidak ditemukan");
  if (e.status !== "ditahan" && e.status !== "gagal") throw Errors.forbiddenState("Hanya entri yang ditahan atau gagal yang bisa dikirim ulang");
  const pelaku = await pelakuDari(actor);
  let ok: boolean;
  try {
    ok = await antreanDal.ubah(id, ["ditahan", "gagal"], {
      status: "menunggu",
      percobaan: 0,
      perluCek: true,
      jadwalAt: new Date(),
      selesaiAt: null,
      keterangan: `Dikirim ulang oleh ${pelaku.nama}`,
    });
  } catch (err) {
    if (err instanceof Error && "code" in err && (err as { code?: string }).code === "P2002") {
      throw Errors.conflict("Klaim ini sudah punya entri lain di antrean — lihat entri yang aktif");
    }
    throw err;
  }
  if (!ok) throw Errors.conflict("Entri antrean sudah berubah — muat ulang");
  const h = await prosesEntri(id, pelaku, { abaikanJadwal: true });
  if (h) lempar(h);
  return getAntrean();
}

/** Batalkan entri menunggu/ditahan. Klaim kembali "belum dikirim" (bila belum terkirim sebagian). */
export async function batalEntri(id: string, actor: Actor): Promise<AntreanKirimDTO> {
  const e = await antreanDal.findById(id);
  if (!e) throw Errors.notFound("Entri antrean tidak ditemukan");
  if (e.status === "diproses") throw Errors.conflict("Entri sedang dikirim — tunggu selesai lalu muat ulang");
  if (e.status !== "menunggu" && e.status !== "ditahan") throw Errors.forbiddenState("Entri ini sudah selesai");
  const nama = await resolveActorNama(actor);
  const ok = await antreanDal.ubah(id, ["menunggu", "ditahan"], { status: "dibatalkan", selesaiAt: new Date(), dibatalkanOleh: nama, keterangan: `Dibatalkan oleh ${nama}` });
  if (!ok) throw Errors.conflict("Entri antrean sudah berubah — muat ulang");
  const k = await klaimDal.findById(e.klaimId);
  if (k && !k.deletedAt) {
    const sebagian = tahapDari(k.tahap) === "Terkirim";
    await klaimDal.updateSistem(k.id, {
      kirimStatus: sebagian ? "ditahan" : "belum",
      kirimKeterangan: sebagian ? "Pengiriman ke sebagian pusat data dihentikan dari antrean" : "Pengiriman dibatalkan dari antrean",
    });
  }
  return getAntrean();
}

/** Tombol "Proses sekarang" di konsol. */
export async function prosesSekarang(): Promise<{ tick: TickAntrean; antrean: AntreanKirimDTO }> {
  const tick = await prosesJatuhTempo(50);
  return { tick, antrean: await getAntrean() };
}

