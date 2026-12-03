import "server-only";

/**
 * Grouping & penguncian iDRG — C-A07 `grouper` iDRG stage 1/2 (C-M09/C-M10) · C-A08 `idrg_grouper_final` (C-M11) /
 * `idrg_grouper_reedit` (C-M12). Grouping INA-CBG (C-M16/C-M17) menyusul di langkah 3.
 *
 * Aturan:
 * • E-Klaim mengelompokkan dari data yang TERSIMPAN di E-Klaim, jadi grouping butuh data klaim yang pernah
 *   terkirim (`set_claim_data`) + diagnosa utama iDRG. Tanpa itu E-Klaim menjawab E2014/E2016/E2017.
 * • Stage 2 hanya memutuskan opsi top-up dari stage 1 terakhir (kosong = tolak semua, notasi `#`).
 * • Final ditolak bila hasil tidak bisa di-grouping (`36…`, C-E2), opsi top-up belum diputuskan, atau data
 *   EHIS berubah sesudah data klaim dikirim (basi) — hasil yang dikunci harus berasal dari data terkini.
 * • Re-edit membuka kunci iDRG; hasil grouping tetap ada di E-Klaim (status kembali `normal`) → tahap
 *   IdrgGrouped. Koding & hasil INA-CBG yang dibangun dari iDRG lama gugur.
 * • Versi & tahap diperiksa ULANG di dalam kunci SEP sebelum memanggil E-Klaim. Sesudah E-Klaim menerima,
 *   hasilnya DICATAT tanpa penjaga versi (`updateSinkron`): perubahan sudah terjadi di sumber kebenaran
 *   (EKL-R11), menolaknya di DB hanya membuat EHIS dan E-Klaim tidak selaras.
 * • Galat kelas tahap (E2009/E2011/E2039 …) = tahap lokal basi → tarik `get_claim_data` dulu, lalu galat
 *   dikembalikan bersama tahap sebenarnya (EKL-R11).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction, type Tx } from "@/lib/db/prisma";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, KlaimTahap, OpsiGroupingDTO } from "@/lib/schemas/eklaim/klaim";
import type { GroupingInputParsed } from "@/lib/schemas/eklaim/klaimInput";
import { resolveActorNama } from "@/lib/services/actorName";
import { runIdrgDari, type RunGroupingBaru } from "./groupingMapper";
import { groupingDto, indeksTahap, tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim } from "./klaimService";
import { adopsiDariEklaim } from "./klaimSinkronService";
import { galatDto, galatKeAppError, modeKlaim, panggilTeraudit, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";

const BISA_GROUPING: readonly KlaimTahap[] = ["Draft", "IdrgGrouped"];
/** iDRG terkunci — juga saat INA-CBG sudah berjalan (re-edit iDRG menggugurkan INA-CBG). */
const BISA_REEDIT: readonly KlaimTahap[] = ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"];

const MSG_VERSI = "Klaim telah diubah pengguna lain — muat ulang";

function cekVersi(k: KlaimRow, expectedVersion: number) {
  if (k.version !== expectedVersion) throw Errors.conflictVersion(MSG_VERSI);
}

const sudahFinalKlaim = (t: KlaimTahap) => indeksTahap(t) >= indeksTahap("Final");

/** Tahap tidak mengizinkan grouping iDRG — pesan menyebut jalan keluarnya. */
function tolakGrouping(t: KlaimTahap): never {
  if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk grouping ulang (E2009)");
  throw Errors.forbiddenState("iDRG sudah final — buka kunci (re-edit) iDRG dulu untuk grouping ulang (E2011)");
}

async function konteks(actor: Actor, k: KlaimRow): Promise<KonteksPanggil> {
  return { actor, actorNama: await resolveActorNama(actor), klaimId: k.id, noSep: k.noSep, klaimMode: modeKlaim(k.mode) };
}

/**
 * Galat E-Klaim → simpan di header + lempar. Galat tahap: tahap lokal tertinggal dari E-Klaim → tarik dulu
 * (best-effort; kegagalan tarik tidak menutupi galat aslinya).
 */
async function gagal(k: KlaimRow, pc: KonteksPanggil, actor: Actor, e: EklaimError, method: string): Promise<never> {
  if (e.kelas === "tahap") {
    const ditarik = await adopsiDariEklaim(k, pc, actor).then(
      () => true,
      () => false,
    );
    const g = galatKeAppError(e, method);
    await klaimDal.updateSistem(k.id, { galat: galatDto(e, method) });
    throw new AppError(g.code, ditarik ? `${g.message} — tahap klaim sudah disinkronkan dari E-Klaim` : g.message, g.details);
  }
  await klaimDal.updateSistem(k.id, { galat: galatDto(e, method) });
  throw galatKeAppError(e, method);
}

/** Respons sukses tanpa `response_idrg` = kontrak tidak terpenuhi (bukan isian pengguna). */
function galatTanpaHasil(): EklaimError {
  return { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: "Respons grouper E-Klaim tidak memuat hasil iDRG (response_idrg)" };
}

/** Galat yang ditampilkan di header saat hasil grouping tidak bisa di-grouping (`36…`). */
function galatUngroupable(run: RunGroupingBaru, method: string) {
  return {
    kode: run.kodeHasil,
    pesan: `Hasil iDRG tidak bisa di-grouping: ${run.deskripsi || run.kodeHasil} — perbaiki koding lalu grouping ulang`,
    kelas: "grouping" as const,
    method,
    at: new Date().toISOString(),
  };
}

const runIdrg = (runs: Awaited<ReturnType<typeof klaimDal.listGrouping>>) => runs.filter((r) => r.sistem === "idrg");

// ── C-A07 grouping ──────────────────────────────────────────

export async function groupingKlaim(id: string, input: GroupingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  if (input.sistem === "inacbg") {
    throw Errors.forbiddenState("Grouping INA-CBG lewat server E-Klaim belum tersedia (langkah 3)");
  }
  const awal = await muatKlaim(id);
  cekVersi(awal, input.expectedVersion);
  if (!BISA_GROUPING.includes(tahapDari(awal.tahap))) tolakGrouping(tahapDari(awal.tahap));

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, input.expectedVersion);
    const tahap = tahapDari(k.tahap);
    if (!BISA_GROUPING.includes(tahap)) tolakGrouping(tahap);
    const pc = await konteks(actor, k);
    const run = input.stage === 1 ? await stage1(k, pc, actor) : await stage2(k, pc, actor, input.pilihan, tahap);

    const method = `grouper · idrg · stage ${input.stage}`;
    await transaction(async (tx) => {
      await klaimDal.insertGrouping({ ...run, klaimId: k.id, olehNama: pc.actorNama, olehUserId: actor.userId }, tx);
      await klaimDal.updateSinkron(
        k.id,
        {
          tahap: "IdrgGrouped",
          koderNama: pc.actorNama,
          koderUserId: actor.userId,
          galat: run.valid ? null : galatUngroupable(run, method),
        },
        tx,
      );
    });
  });
  return detailDto(await muatKlaim(id), actor);
}

type RunTercatat = RunGroupingBaru & { respons: object };

/** Stage 1 — grouper membaca data klaim & koding iDRG yang tersimpan di E-Klaim. */
async function stage1(k: KlaimRow, pc: KonteksPanggil, actor: Actor): Promise<RunTercatat> {
  if (!k.dataDikirimAt) {
    throw Errors.forbiddenState("Data klaim belum pernah tersimpan di E-Klaim — kirim data klaim dulu, lalu grouping");
  }
  const koding = await klaimDal.listKoding(k.id);
  if (!koding.some((r) => r.sistem === "idrg" && r.jenis === "dx")) {
    throw Errors.validation("Belum ada diagnosa iDRG — simpan koding dulu sebelum grouping");
  }
  const h = await panggilTeraudit(pc, METHOD.grouper, { nomor_sep: k.noSep }, { stage: "1", grouper: "idrg" });
  if (!h.ok) return gagal(k, pc, actor, h.error, METHOD.grouper);
  const r = h.respons.response_idrg;
  if (!r?.drg_code) return gagal(k, pc, actor, galatTanpaHasil(), METHOD.grouper);
  return { ...runIdrgDari({ ...r, drg_code: r.drg_code }, { stage: 1 }), respons: r };
}

/** Stage 2 — putuskan opsi top-up stage 1 terakhir (kosong = tolak semua). */
async function stage2(k: KlaimRow, pc: KonteksPanggil, actor: Actor, pilihan: string[], tahap: KlaimTahap): Promise<RunTercatat> {
  const s1 = runIdrg(await klaimDal.listGrouping([k.id])).filter((r) => r.stage === 1).at(-1);
  const opsi: OpsiGroupingDTO[] = s1 ? groupingDto(s1).opsi : [];
  if (tahap !== "IdrgGrouped" || !s1 || opsi.length === 0) {
    throw Errors.forbiddenState("Tidak ada opsi top-up untuk dipilih — jalankan grouping stage 1 dulu");
  }
  const asing = pilihan.filter((p) => !opsi.some((o) => o.kode === p));
  if (asing.length > 0) throw Errors.validation(`Top-up ${asing.join(", ")} tidak ada di opsi hasil grouping`);

  const topup = pilihan.length > 0 ? pilihan.join("#") : "#";
  const h = await panggilTeraudit(pc, METHOD.grouper, { nomor_sep: k.noSep, topup_codes: topup }, { stage: "2", grouper: "idrg" });
  if (!h.ok) return gagal(k, pc, actor, h.error, METHOD.grouper);
  const r = h.respons.response_idrg;
  if (!r?.drg_code) return gagal(k, pc, actor, galatTanpaHasil(), METHOD.grouper);
  const run = runIdrgDari({ ...r, drg_code: r.drg_code }, { stage: 2, opsiStage1: opsi });
  // Pilihan dicatat dari permintaan bila E-Klaim tidak menggemakan `topup` (bentuk stage 2 belum teruji dev).
  return { ...run, pilihan: run.pilihan.length > 0 ? run.pilihan : pilihan, respons: r };
}

// ── C-A08 final & re-edit iDRG ──────────────────────────────

/** Satu langkah kunci/buka: periksa → panggil E-Klaim di luar transaksi → catat (EKL-R4). */
async function langkahIdrg(
  id: string,
  expectedVersion: number,
  actor: Actor,
  method: typeof METHOD.idrgGrouperFinal | typeof METHOD.idrgGrouperReedit,
  periksa: (k: KlaimRow, tahap: KlaimTahap) => Promise<void>,
  catat: (k: KlaimRow, tx: Tx) => Promise<unknown>,
): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  cekVersi(awal, expectedVersion);
  await periksa(awal, tahapDari(awal.tahap));

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, expectedVersion);
    await periksa(k, tahapDari(k.tahap));
    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, method, { nomor_sep: k.noSep });
    if (!h.ok) await gagal(k, pc, actor, h.error, method);
    await transaction((tx) => catat(k, tx));
  });
  return detailDto(await muatKlaim(id), actor);
}

export function finalIdrg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahIdrg(
    id,
    expectedVersion,
    actor,
    METHOD.idrgGrouperFinal,
    async (k, tahap) => {
      if (tahap !== "IdrgGrouped") {
        if (sudahFinalKlaim(tahap) || BISA_REEDIT.includes(tahap)) throw Errors.forbiddenState("iDRG sudah final");
        throw Errors.forbiddenState("Klaim belum di-grouping iDRG — jalankan grouping dulu (E2017)");
      }
      const runs = runIdrg(await klaimDal.listGrouping([k.id]));
      const akhir = runs.at(-1);
      if (!akhir) throw Errors.forbiddenState("Klaim belum di-grouping iDRG — jalankan grouping dulu (E2017)");
      if (!akhir.valid) throw Errors.validation(`Hasil iDRG ${akhir.kodeHasil} tidak bisa di-grouping — perbaiki koding lalu grouping ulang`);
      if (akhir.stage === 1 && groupingDto(akhir).opsi.length > 0) {
        throw Errors.validation("Putuskan opsi top-up dulu (pilih atau tolak semua) sebelum final iDRG");
      }
      if (k.basi) {
        throw Errors.conflict(`Data EHIS berubah sesudah data klaim dikirim${k.basiAlasan ? ` (${k.basiAlasan})` : ""} — kirim ulang data klaim lalu grouping ulang`);
      }
    },
    (k, tx) => klaimDal.updateSinkron(k.id, { tahap: "IdrgFinal", idrgFinalAt: new Date(), galat: null }, tx),
  );
}

export function reeditIdrg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahIdrg(
    id,
    expectedVersion,
    actor,
    METHOD.idrgGrouperReedit,
    async (_k, tahap) => {
      if (sudahFinalKlaim(tahap)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu sebelum re-edit iDRG (E2009)");
      if (!BISA_REEDIT.includes(tahap)) throw Errors.forbiddenState("iDRG belum final — tidak ada yang perlu dibuka");
    },
    async (k, tx) => {
      // Koding INA-CBG diturunkan dari iDRG final (import) → gugur bersama kunci iDRG.
      await klaimDal.gantiKoding(k.id, "inacbg", "dx", [], tx);
      await klaimDal.gantiKoding(k.id, "inacbg", "px", [], tx);
      await klaimDal.updateSinkron(k.id, { tahap: "IdrgGrouped", idrgFinalAt: null, inacbgFinalAt: null, galat: null }, tx);
    },
  );
}
