import "server-only";

/**
 * Grouping & penguncian — C-A07 `grouper` stage 1/2 (iDRG C-M09/C-M10 · INA-CBG C-M16/C-M17) · C-A08
 * `idrg_grouper_final`/`idrg_grouper_reedit` (C-M11/C-M12) · C-A11 `inacbg_grouper_final`/`inacbg_grouper_reedit`
 * (C-M18/C-M19).
 *
 * Aturan:
 * • E-Klaim mengelompokkan dari data yang TERSIMPAN di E-Klaim. iDRG butuh data klaim yang pernah terkirim
 *   (`set_claim_data`) + diagnosa utama iDRG; INA-CBG butuh koding hasil import + diagnosa utama, dan semua kode
 *   IM yang tidak berlaku sudah diganti (E2101). Tanpa itu E-Klaim menjawab E2014/E2016/E2017/E2101.
 * • Stage 2 hanya memutuskan opsi dari stage 1 terakhir sistem itu (top-up iDRG · special CMG INA-CBG);
 *   kosong = tolak semua, notasi `#` (C-T5 "hapus semua" — membersihkan pilihan sebelumnya di E-Klaim).
 * • Final ditolak bila hasil tidak bisa di-grouping (iDRG `36…`, INA-CBG `X…`, C-E2), opsi stage 2 belum
 *   diputuskan, kode IM tersisa (INA-CBG), atau data EHIS berubah sesudah data klaim dikirim (basi).
 * • Re-edit membuka kunci; hasil grouping tetap ada di E-Klaim (status kembali `normal`) → IdrgGrouped /
 *   InacbgGrouped. Re-edit iDRG menggugurkan koding & hasil INA-CBG (dibangun dari iDRG lama).
 * • Versi & tahap diperiksa ULANG di dalam kunci SEP sebelum memanggil E-Klaim. Sesudah E-Klaim menerima,
 *   hasilnya DICATAT tanpa penjaga versi (`updateSinkron`): perubahan sudah terjadi di sumber kebenaran
 *   (EKL-R11), menolaknya di DB hanya membuat EHIS dan E-Klaim tidak selaras.
 * • Galat kelas tahap (E2009/E2011/E2039 …) = tahap lokal basi → tarik `get_claim_data` dulu (`langkahKlaim`).
 * • INA-CBG: `nomor_sep` final/re-edit dikirim di data + metadata (letak belum teruji dev, C-T8 fase H).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { ResponsMethod } from "@/lib/eklaim/server/kontrak";
import { METHOD } from "@/lib/eklaim/server/methods";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, KlaimTahap, OpsiGroupingDTO } from "@/lib/schemas/eklaim/klaim";
import type { GroupingInputParsed } from "@/lib/schemas/eklaim/klaimInput";
import { runIdrgDari, runInacbgDari, tarifTakTerbaca, type RunGroupingBaru } from "./groupingMapper";
import { groupingDto, tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim } from "./klaimService";
import { modeKlaim, panggilTeraudit, resolveKoneksi, type KoneksiAktif, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { cekVersi, gagal, konteks, sudahFinalKlaim } from "./langkahKlaim";

type Sistem = "idrg" | "inacbg";
type RunTercatat = RunGroupingBaru & { respons: object };
type ResponsGrouper = ResponsMethod<typeof METHOD.grouper>;

const NAMA: Record<Sistem, string> = { idrg: "iDRG", inacbg: "INA-CBG" };
const OPSI: Record<Sistem, string> = { idrg: "top-up", inacbg: "special CMG" };
const BISA_GROUPING: Record<Sistem, readonly KlaimTahap[]> = {
  idrg: ["Draft", "IdrgGrouped"],
  inacbg: ["InacbgKoding", "InacbgGrouped"],
};
const TAHAP_GROUPED: Record<Sistem, KlaimTahap> = { idrg: "IdrgGrouped", inacbg: "InacbgGrouped" };
/** iDRG terkunci — juga saat INA-CBG sudah berjalan (re-edit iDRG menggugurkan INA-CBG). */
const BISA_REEDIT_IDRG: readonly KlaimTahap[] = ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"];

/** Tahap tidak mengizinkan grouping — pesan menyebut jalan keluarnya. */
function tolakGrouping(sistem: Sistem, t: KlaimTahap): never {
  if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk grouping ulang (E2009)");
  if (sistem === "idrg") throw Errors.forbiddenState("iDRG sudah final — buka kunci (re-edit) iDRG dulu untuk grouping ulang (E2011)");
  if (t === "InacbgFinal") throw Errors.forbiddenState("INA-CBG sudah final — buka kunci (re-edit) INA-CBG dulu untuk grouping ulang (E2011)");
  throw Errors.forbiddenState("Koding INA-CBG belum ada — final iDRG lalu import ke INA-CBG dulu");
}

/** Respons sukses tanpa hasil sistem yang diminta = kontrak tidak terpenuhi (bukan isian pengguna). */
function galatTanpaHasil(sistem: Sistem): EklaimError {
  const kunci = sistem === "idrg" ? "response_idrg" : "response_inacbg";
  return { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: `Respons grouper E-Klaim tidak memuat hasil ${NAMA[sistem]} (${kunci})` };
}

/** Galat yang ditampilkan di header saat hasil grouping tidak bisa di-grouping (`36…` / `X…`). */
function galatUngroupable(sistem: Sistem, run: RunGroupingBaru, method: string) {
  return {
    kode: run.kodeHasil,
    pesan: `Hasil ${NAMA[sistem]} tidak bisa di-grouping: ${run.deskripsi || run.kodeHasil} — perbaiki koding lalu grouping ulang`,
    kelas: "grouping" as const,
    method,
    at: new Date().toISOString(),
  };
}

/** Hasil valid tanpa tarif terbaca — tampil di header; final ditolak (`siapFinal`). */
function galatTanpaTarif(sistem: Sistem, run: RunGroupingBaru, method: string) {
  return {
    kode: run.kodeHasil,
    pesan: `Hasil ${NAMA[sistem]} ${run.kodeHasil} diterima tanpa tarif yang terbaca EHIS — laporkan ke tim EHIS; jangan final dulu`,
    kelas: "lain" as const,
    method,
    at: new Date().toISOString(),
  };
}

/** Hasil grouper sistem yang diminta → run (null = respons tanpa hasil). */
function hasilDari(sistem: Sistem, r: ResponsGrouper, opts: { stage: 1 | 2; opsiStage1?: OpsiGroupingDTO[] }): RunTercatat | null {
  if (sistem === "idrg") {
    const h = r.response_idrg;
    return h?.drg_code ? { ...runIdrgDari({ ...h, drg_code: h.drg_code }, opts), respons: h } : null;
  }
  const h = r.response_inacbg;
  return h?.cbg.code ? { ...runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code } }, opts), respons: h } : null;
}

const runSistem = (runs: Awaited<ReturnType<typeof klaimDal.listGrouping>>, sistem: Sistem) => runs.filter((r) => r.sistem === sistem);

// ── C-A07 grouping ──────────────────────────────────────────

export async function groupingKlaim(id: string, input: GroupingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  const sistem = input.sistem;
  const awal = await muatKlaim(id);
  cekVersi(awal, input.expectedVersion);
  if (!BISA_GROUPING[sistem].includes(tahapDari(awal.tahap))) tolakGrouping(sistem, tahapDari(awal.tahap));

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, input.expectedVersion);
    const tahap = tahapDari(k.tahap);
    if (!BISA_GROUPING[sistem].includes(tahap)) tolakGrouping(sistem, tahap);
    const pc = await konteks(actor, k);
    const run = input.stage === 1 ? await stage1(sistem, k, pc) : await stage2(sistem, k, pc, input.pilihan, tahap);

    const method = `grouper · ${sistem} · stage ${input.stage}`;
    await transaction(async (tx) => {
      await klaimDal.insertGrouping({ ...run, klaimId: k.id, olehNama: pc.actorNama, olehUserId: actor.userId }, tx);
      await klaimDal.updateSinkron(
        k.id,
        {
          tahap: TAHAP_GROUPED[sistem],
          koderNama: pc.actorNama,
          koderUserId: actor.userId,
          galat: !run.valid ? galatUngroupable(sistem, run, method) : tarifTakTerbaca(run) ? galatTanpaTarif(sistem, run, method) : null,
        },
        tx,
      );
    });
  });
  return detailDto(await muatKlaim(id), actor);
}

/** Prasyarat stage 1 di sisi EHIS — ditolak sebelum memanggil E-Klaim. */
async function prasyaratStage1(sistem: Sistem, k: KlaimRow, kon: KoneksiAktif) {
  const koding = (await klaimDal.listKoding(k.id)).filter((r) => r.sistem === sistem);
  if (sistem === "idrg" && !k.dataDikirimAt) {
    throw Errors.forbiddenState("Data klaim belum pernah tersimpan di E-Klaim — kirim data klaim dulu, lalu grouping");
  }
  // Grouper membaca kode tarif dari data klaim tersimpan; tanpa kode tarif dijawab E2014 (teruji dev 2026-12-04,
  // tiruan meniru). Klaim dari instance lain sudah ditolak `panggilTeraudit`.
  if (modeKlaim(k.mode) === kon.mode && !kon.kodeTarif) {
    throw Errors.forbiddenState(
      "Kode tarif RS belum diatur — E-Klaim menolak grouping tanpa kode tarif (E2014). Minta admin mengisi kode tarif di E-Klaim → Konfigurasi, lalu kirim ulang data klaim sebelum grouping",
    );
  }
  if (!koding.some((r) => r.jenis === "dx")) {
    throw Errors.validation(`Belum ada diagnosa ${NAMA[sistem]} — simpan koding dulu sebelum grouping`);
  }
  const im = koding.filter((r) => r.imTidakBerlaku).map((r) => r.kode);
  if (sistem === "inacbg" && im.length > 0) {
    throw Errors.validation(`Ganti dulu kode IM yang tidak berlaku di INA-CBG: ${im.join(", ")} (E2101)`);
  }
}

/** Stage 1 — grouper membaca data klaim & koding sistem itu yang tersimpan di E-Klaim. */
async function stage1(sistem: Sistem, k: KlaimRow, pc: KonteksPanggil): Promise<RunTercatat> {
  const kon = await resolveKoneksi();
  await prasyaratStage1(sistem, k, kon);
  const h = await panggilTeraudit(pc, METHOD.grouper, { nomor_sep: k.noSep }, { stage: "1", grouper: sistem }, kon);
  if (!h.ok) return gagal(k, pc, h.error, METHOD.grouper);
  return hasilDari(sistem, h.respons, { stage: 1 }) ?? gagal(k, pc, galatTanpaHasil(sistem), METHOD.grouper);
}

/** Stage 2 — putuskan opsi stage 1 terakhir (top-up iDRG / special CMG INA-CBG; kosong = tolak semua). */
async function stage2(sistem: Sistem, k: KlaimRow, pc: KonteksPanggil, pilihan: string[], tahap: KlaimTahap): Promise<RunTercatat> {
  const s1 = runSistem(await klaimDal.listGrouping([k.id]), sistem).filter((r) => r.stage === 1).at(-1);
  const opsi: OpsiGroupingDTO[] = s1 ? groupingDto(s1).opsi : [];
  if (tahap !== TAHAP_GROUPED[sistem] || !s1 || opsi.length === 0) {
    throw Errors.forbiddenState(`Tidak ada opsi ${OPSI[sistem]} untuk dipilih — jalankan grouping stage 1 dulu`);
  }
  const asing = pilihan.filter((p) => !opsi.some((o) => o.kode === p));
  if (asing.length > 0) throw Errors.validation(`${OPSI[sistem]} ${asing.join(", ")} tidak ada di opsi hasil grouping`);

  const notasi = pilihan.length > 0 ? pilihan.join("#") : "#";
  const data = sistem === "idrg" ? { nomor_sep: k.noSep, topup_codes: notasi } : { nomor_sep: k.noSep, special_cmg: notasi };
  const h = await panggilTeraudit(pc, METHOD.grouper, data, { stage: "2", grouper: sistem });
  if (!h.ok) return gagal(k, pc, h.error, METHOD.grouper);
  const run = hasilDari(sistem, h.respons, { stage: 2, opsiStage1: opsi }) ?? (await gagal(k, pc, galatTanpaHasil(sistem), METHOD.grouper));
  // Pilihan dicatat dari permintaan bila E-Klaim tidak menggemakannya (bentuk stage 2 belum teruji dev).
  return { ...run, pilihan: run.pilihan.length > 0 ? run.pilihan : pilihan };
}

// ── C-A08 / C-A11 final & re-edit ───────────────────────────

type MethodKunci =
  | typeof METHOD.idrgGrouperFinal
  | typeof METHOD.idrgGrouperReedit
  | typeof METHOD.inacbgGrouperFinal
  | typeof METHOD.inacbgGrouperReedit;

/** Satu langkah kunci/buka: periksa → panggil E-Klaim di luar transaksi → catat (EKL-R4). */
async function langkahKunci(
  id: string,
  expectedVersion: number,
  actor: Actor,
  method: MethodKunci,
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
    const inacbg = method === METHOD.inacbgGrouperFinal || method === METHOD.inacbgGrouperReedit;
    const h = await panggilTeraudit(pc, method, { nomor_sep: k.noSep }, inacbg ? { nomor_sep: k.noSep } : {});
    if (!h.ok) await gagal(k, pc, h.error, method);
    await transaction((tx) => catat(k, tx));
  });
  return detailDto(await muatKlaim(id), actor);
}

/** Pemeriksaan bersama sebelum final: hasil terakhir valid, opsi stage 2 diputuskan, data tidak basi. */
async function siapFinal(sistem: Sistem, k: KlaimRow) {
  const akhir = runSistem(await klaimDal.listGrouping([k.id]), sistem).at(-1);
  if (!akhir) throw Errors.forbiddenState(`Klaim belum di-grouping ${NAMA[sistem]} — jalankan grouping dulu (E2017)`);
  if (!akhir.valid) throw Errors.validation(`Hasil ${NAMA[sistem]} ${akhir.kodeHasil} tidak bisa di-grouping — perbaiki koding lalu grouping ulang`);
  if (tarifTakTerbaca(akhir)) {
    throw Errors.validation(`Hasil ${NAMA[sistem]} ${akhir.kodeHasil} tercatat bertarif Rp 0 — tekan Tarik untuk membaca ulang tarif dari E-Klaim sebelum final`);
  }
  if (akhir.stage === 1 && groupingDto(akhir).opsi.length > 0) {
    throw Errors.validation(`Putuskan opsi ${OPSI[sistem]} dulu (pilih atau tolak semua) sebelum final ${NAMA[sistem]}`);
  }
  if (k.basi) {
    throw Errors.conflict(`Data EHIS berubah sesudah data klaim dikirim${k.basiAlasan ? ` (${k.basiAlasan})` : ""} — kirim ulang data klaim lalu grouping ulang`);
  }
}

export function finalIdrg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahKunci(
    id,
    expectedVersion,
    actor,
    METHOD.idrgGrouperFinal,
    async (k, tahap) => {
      if (tahap !== "IdrgGrouped") {
        if (sudahFinalKlaim(tahap) || BISA_REEDIT_IDRG.includes(tahap)) throw Errors.forbiddenState("iDRG sudah final");
        throw Errors.forbiddenState("Klaim belum di-grouping iDRG — jalankan grouping dulu (E2017)");
      }
      await siapFinal("idrg", k);
    },
    (k, tx) => klaimDal.updateSinkron(k.id, { tahap: "IdrgFinal", idrgFinalAt: new Date(), galat: null }, tx),
  );
}

export function reeditIdrg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahKunci(
    id,
    expectedVersion,
    actor,
    METHOD.idrgGrouperReedit,
    async (_k, tahap) => {
      if (sudahFinalKlaim(tahap)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu sebelum re-edit iDRG (E2009)");
      if (!BISA_REEDIT_IDRG.includes(tahap)) throw Errors.forbiddenState("iDRG belum final — tidak ada yang perlu dibuka");
    },
    async (k, tx) => {
      // Koding INA-CBG diturunkan dari iDRG final (import) → gugur bersama kunci iDRG.
      await klaimDal.gantiKoding(k.id, "inacbg", "dx", [], tx);
      await klaimDal.gantiKoding(k.id, "inacbg", "px", [], tx);
      await klaimDal.updateSinkron(k.id, { tahap: "IdrgGrouped", idrgFinalAt: null, inacbgFinalAt: null, galat: null }, tx);
    },
  );
}

export function finalInacbg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahKunci(
    id,
    expectedVersion,
    actor,
    METHOD.inacbgGrouperFinal,
    async (k, tahap) => {
      if (tahap !== "InacbgGrouped") {
        if (sudahFinalKlaim(tahap) || tahap === "InacbgFinal") throw Errors.forbiddenState("INA-CBG sudah final");
        throw Errors.forbiddenState("Klaim belum di-grouping INA-CBG — jalankan grouping dulu (E2017)");
      }
      const im = (await klaimDal.listKoding(k.id)).filter((r) => r.sistem === "inacbg" && r.imTidakBerlaku).map((r) => r.kode);
      if (im.length > 0) throw Errors.validation(`Ganti dulu kode IM yang tidak berlaku di INA-CBG: ${im.join(", ")} (E2101)`);
      await siapFinal("inacbg", k);
    },
    (k, tx) => klaimDal.updateSinkron(k.id, { tahap: "InacbgFinal", inacbgFinalAt: new Date(), galat: null }, tx),
  );
}

export function reeditInacbg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  return langkahKunci(
    id,
    expectedVersion,
    actor,
    METHOD.inacbgGrouperReedit,
    async (_k, tahap) => {
      if (sudahFinalKlaim(tahap)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu sebelum re-edit INA-CBG (E2009)");
      if (tahap !== "InacbgFinal") throw Errors.forbiddenState("INA-CBG belum final — tidak ada yang perlu dibuka");
    },
    // Hasil grouping tetap ada di E-Klaim (status kembali normal) → koder bisa ubah koding atau grouping ulang.
    (k, tx) => klaimDal.updateSinkron(k.id, { tahap: "InacbgGrouped", inacbgFinalAt: null, galat: null }, tx),
  );
}
