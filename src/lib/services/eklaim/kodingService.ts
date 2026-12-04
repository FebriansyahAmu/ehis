import "server-only";

/**
 * Koding klaim — C-A06 iDRG (`idrg_diagnosa_set` C-M05 + `idrg_procedure_set` C-M07) dan C-A10 INA-CBG
 * (`inacbg_diagnosa_set` C-M14 + `inacbg_procedure_set` C-M15). Satu alur, aturan per sistem di `ATURAN`.
 *
 * Aturan:
 * • iDRG hanya pada Draft / IdrgGrouped (sesudah final → re-edit iDRG, E2011). INA-CBG hanya sesudah import,
 *   pada InacbgKoding / InacbgGrouped (sesudah final → re-edit INA-CBG).
 * • Kode divalidasi ke referensi E-Klaim sistemnya (C-A19, cache 24 jam) — deskripsi disimpan sebagai
 *   snapshot, bukan diambil dari klien. Kode tak dikenal → VALIDATION dengan daftar lengkap kode yang salah.
 *   Pengecualian INA-CBG: kode IM hasil import yang BELUM diganti boleh tetap tersimpan (ditandai E2101,
 *   pekerjaan bisa dicicil); grouping & final menolaknya sampai habis.
 * • Notasi dibangun server (C-T5): `A#B` (diagnosa pertama = utama) · `X+2#Y` · daftar kosong = `#`.
 * • Versi diperiksa ULANG di dalam kunci SEP sebelum memanggil E-Klaim — dua simpan serentak tidak bisa
 *   sama-sama menulis ke E-Klaim lalu salah satunya ditolak DB (E-Klaim & DB tetap selaras).
 * • Isi kode tidak berubah (urutan, kode, jumlah sama) → E-Klaim tidak dipanggil; hanya metadata (sumber
 *   klinis) yang diperbarui. Berubah → hasil grouping sistem itu gugur (IdrgGrouped → Draft ·
 *   InacbgGrouped → InacbgKoding).
 * • Diagnosa sukses tetapi prosedur gagal → DB mengikuti E-Klaim (diagnosa baru tersimpan) TANPA menaikkan
 *   versi, galat dicatat, lalu dilempar → koder cukup menekan Simpan lagi (versi lama masih berlaku).
 * • Galat kelas tahap → tahap ditarik dari E-Klaim dulu (EKL-R11, `langkahKlaim.gagal`).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction } from "@/lib/db/prisma";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { BarisKodingBaru } from "@/lib/dal/eklaim/klaimDal";
import type { GalatEklaimDTO, KlaimDetailDTO, KlaimTahap, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import type { SimpanKodingInputParsed } from "@/lib/schemas/eklaim/klaimInput";
import { resolveActorNama } from "@/lib/services/actorName";
import { tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim } from "./klaimService";
import { galatIm } from "./kodingInacbgCermin";
import { galatDto, galatKeAppError, panggilTeraudit, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { MSG_VERSI, cekVersi, gagal, konteks, sudahFinalKlaim } from "./langkahKlaim";
import { bangunNotasi, grupSettingKe, tandaKode } from "./notasiKode";
import { normalKode, resolveKode } from "./referensiService";

type Sistem = "idrg" | "inacbg";
type Jenis = "dx" | "px";
type KodingRow = Awaited<ReturnType<typeof klaimDal.listKoding>>[number];

interface KodeTervalidasi {
  ref: ReferensiKodeDTO;
  jumlah: number;
  sumberKlinis: string | null;
}

interface AturanSistem {
  nama: string;
  label: Record<Jenis, string>;
  bisa: readonly KlaimTahap[];
  /** Tahap sesudah isi koding berubah — hasil grouping sistem ini gugur. */
  mundurKe: KlaimTahap;
  tolak: (t: KlaimTahap) => never;
  method: Record<Jenis, string>;
}

const ATURAN: Record<Sistem, AturanSistem> = {
  idrg: {
    nama: "iDRG",
    label: { dx: "ICD-10-IM", px: "ICD-9-CM-IM" },
    bisa: ["Draft", "IdrgGrouped"],
    mundurKe: "Draft",
    tolak: (t) => {
      if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk mengubah koding (E2009)");
      throw Errors.forbiddenState("iDRG sudah final — re-edit iDRG dulu untuk mengubah koding (E2011)");
    },
    method: { dx: METHOD.idrgDiagnosaSet, px: METHOD.idrgProcedureSet },
  },
  inacbg: {
    nama: "INA-CBG",
    label: { dx: "ICD-10 2010", px: "ICD-9-CM 2010" },
    bisa: ["InacbgKoding", "InacbgGrouped"],
    mundurKe: "InacbgKoding",
    tolak: (t) => {
      if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk mengubah koding INA-CBG (E2009)");
      if (t === "InacbgFinal") throw Errors.forbiddenState("INA-CBG sudah final — re-edit INA-CBG dulu untuk mengubah koding (E2011)");
      throw Errors.forbiddenState("Koding INA-CBG belum ada — final iDRG lalu import ke INA-CBG dulu");
    },
    method: { dx: METHOD.inacbgDiagnosaSet, px: METHOD.inacbgProcedureSet },
  },
};

/**
 * Kirim satu jenis koding. iDRG: `nomor_sep` WAJIB di metadata (teruji dev 2026-12-04, E2030 bila di data).
 * INA-CBG: letak `nomor_sep` belum teruji dev — manual menulis `data`, iDRG terbukti `metadata` → dikirim di
 * keduanya (kunci berlebih diabaikan E-Klaim, teruji pada iDRG). [verifikasi C-T8 fase H]
 */
function kirimKode(pc: KonteksPanggil, sistem: Sistem, jenis: Jenis, noSep: string, notasi: string) {
  const meta = { nomor_sep: noSep };
  if (sistem === "idrg") {
    return jenis === "dx"
      ? panggilTeraudit(pc, METHOD.idrgDiagnosaSet, { diagnosa: notasi }, meta)
      : panggilTeraudit(pc, METHOD.idrgProcedureSet, { procedure: notasi }, meta);
  }
  return jenis === "dx"
    ? panggilTeraudit(pc, METHOD.inacbgDiagnosaSet, { nomor_sep: noSep, diagnosa: notasi }, meta)
    : panggilTeraudit(pc, METHOD.inacbgProcedureSet, { nomor_sep: noSep, procedure: notasi }, meta);
}

async function validasi(
  sistem: Sistem,
  input: SimpanKodingInputParsed,
  actor: Actor,
  tersimpan: readonly KodingRow[],
): Promise<Record<Jenis, KodeTervalidasi[]>> {
  /** INA-CBG: kode IM hasil import yang masih tersimpan & ditandai boleh dipertahankan. */
  const imLama = (jenis: Jenis, kode: string): ReferensiKodeDTO | null => {
    if (sistem !== "inacbg") return null;
    const r = tersimpan.find((x) => x.sistem === "inacbg" && x.jenis === jenis && x.kode === normalKode(kode) && x.imTidakBerlaku);
    return r ? { sistem: "inacbg", jenis, kode: r.kode, deskripsi: r.deskripsi, berlakuInacbg: false } : null;
  };
  const periksa = (jenis: Jenis, daftar: SimpanKodingInputParsed["diagnosa"]) =>
    Promise.all(
      daftar.map(async (d) => ({
        kode: d.kode,
        ref: (await resolveKode(sistem, jenis, d.kode, actor)) ?? imLama(jenis, d.kode),
        jumlah: jenis === "dx" ? 1 : d.jumlah,
        sumberKlinis: d.sumberKlinis,
      })),
    );
  const [dx, px] = await Promise.all([periksa("dx", input.diagnosa), periksa("px", input.prosedur)]);
  const takDikenal = [...dx.map((d) => ({ ...d, jenis: "dx" as const })), ...px.map((d) => ({ ...d, jenis: "px" as const }))].filter((d) => !d.ref);
  if (takDikenal.length > 0) {
    const label = ATURAN[sistem].label;
    throw Errors.validation(
      `Kode tidak dikenal E-Klaim: ${takDikenal.map((d) => `${d.kode} (${label[d.jenis]})`).join(", ")}`,
      { kodeTakDikenal: takDikenal.map((d) => ({ jenis: d.jenis, kode: d.kode })) },
    );
  }
  const ok = (rows: typeof dx): KodeTervalidasi[] => rows.map((r) => ({ ref: r.ref!, jumlah: r.jumlah, sumberKlinis: r.sumberKlinis }));
  return { dx: ok(dx), px: ok(px) };
}

/** C-A06 — simpan koding iDRG. */
export function simpanKodingIdrg(id: string, input: SimpanKodingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  return simpanKoding("idrg", id, input, actor);
}

/** C-A10 — simpan koding INA-CBG (perbaikan sesudah import, termasuk mengganti kode IM E2101). */
export function simpanKodingInacbg(id: string, input: SimpanKodingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  return simpanKoding("inacbg", id, input, actor);
}

async function simpanKoding(sistem: Sistem, id: string, input: SimpanKodingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  const aturan = ATURAN[sistem];
  const awal = await muatKlaim(id);
  cekVersi(awal, input.expectedVersion);
  const tahapAwal = tahapDari(awal.tahap);
  if (!aturan.bisa.includes(tahapAwal)) aturan.tolak(tahapAwal);

  // Validasi kode di luar kunci (bisa memanggil pencarian E-Klaim; tidak mengubah apa pun).
  const kode = await validasi(sistem, input, actor, await klaimDal.listKoding(awal.id));
  const actorNama = await resolveActorNama(actor);

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, input.expectedVersion);
    const tahap = tahapDari(k.tahap);
    if (!aturan.bisa.includes(tahap)) aturan.tolak(tahap);

    const lama = (await klaimDal.listKoding(k.id)).filter((r) => r.sistem === sistem);
    const lamaJenis = (jenis: Jenis) => lama.filter((r) => r.jenis === jenis);
    const isi = (jenis: Jenis) => kode[jenis].map((d) => ({ kode: d.ref.kode, jumlah: d.jumlah }));
    const berubah = (jenis: Jenis) => tandaKode(lamaJenis(jenis)) !== tandaKode(isi(jenis));

    const baris = (jenis: Jenis): BarisKodingBaru[] => {
      const kodes = kode[jenis].map((d) => d.ref.kode);
      return kode[jenis].map((d, i) => {
        // Penulis awal dipertahankan bila kode yang sama sudah ada sebelumnya.
        const sebelumnya = lamaJenis(jenis).find((r) => r.kode === d.ref.kode);
        return {
          urutan: i + 1,
          kode: d.ref.kode,
          deskripsi: d.ref.deskripsi,
          jumlah: d.jumlah,
          grupSetting: jenis === "px" ? grupSettingKe(kodes, i) : null,
          sumberKlinis: d.sumberKlinis,
          // iDRG: kode IM tanpa padanan INA-CBG (perkiraan, dipastikan saat import) · INA-CBG: kode IM tersisa.
          imTidakBerlaku: !d.ref.berlakuInacbg,
          authorNama: sebelumnya ? sebelumnya.authorNama : actorNama,
          authorPegawaiId: sebelumnya ? sebelumnya.authorPegawaiId : actor.pegawaiId,
        };
      });
    };

    const pc = await konteks(actor, k, actorNama);
    const ubahDx = berubah("dx");
    const ubahPx = berubah("px");

    // Tanpa perubahan isi → cukup metadata (sumber klinis), E-Klaim & hasil grouping tidak tersentuh.
    if (!ubahDx && !ubahPx) {
      await transaction(async (tx) => {
        const ok = await klaimDal.updateGuarded(k.id, input.expectedVersion, { koderNama: actorNama, koderUserId: actor.userId }, tx);
        if (!ok) throw Errors.conflictVersion(MSG_VERSI);
        await klaimDal.gantiKoding(k.id, sistem, "dx", baris("dx"), tx);
        await klaimDal.gantiKoding(k.id, sistem, "px", baris("px"), tx);
      });
      return;
    }

    // E-Klaim dulu, di luar transaksi DB (EKL-R4). Diagnosa → prosedur (urutan manual E-Klaim).
    if (ubahDx) {
      const h = await kirimKode(pc, sistem, "dx", k.noSep, bangunNotasi(isi("dx"), "dx"));
      if (!h.ok) await gagal(k, pc, h.error, aturan.method.dx);
    }
    if (ubahPx) {
      const h = await kirimKode(pc, sistem, "px", k.noSep, bangunNotasi(isi("px"), "px"));
      if (!h.ok) {
        // Diagnosa sudah tersimpan di E-Klaim (bila berubah) — DB harus mengikuti sebelum galat dilempar.
        if (!ubahDx) await gagal(k, pc, h.error, aturan.method.px);
        const g = galatKeAppError(h.error, aturan.method.px);
        await transaction(async (tx) => {
          await klaimDal.gantiKoding(k.id, sistem, "dx", baris("dx"), tx);
          await klaimDal.updateSistem(k.id, { galat: galatDto(h.error, aturan.method.px), tahap: aturan.mundurKe }, tx);
        });
        throw new AppError(g.code, `Diagnosa ${aturan.nama} tersimpan, tetapi prosedur gagal — ${g.message}. Tekan Simpan lagi.`, g.details);
      }
    }

    const dxBaru = baris("dx");
    const pxBaru = baris("px");
    // INA-CBG: galat E2101 mengikuti kode IM yang tersisa (hilang sendiri bila semua sudah diganti).
    const galat: GalatEklaimDTO | null =
      sistem === "inacbg" ? galatIm([...dxBaru, ...pxBaru].filter((b) => b.imTidakBerlaku).map((b) => b.kode), aturan.method[ubahPx ? "px" : "dx"]) : null;
    await transaction(async (tx) => {
      const ok = await klaimDal.updateGuarded(
        k.id,
        input.expectedVersion,
        // Koding berubah → hasil grouping sistem ini di E-Klaim gugur (C-SM).
        { koderNama: actorNama, koderUserId: actor.userId, galat, tahap: aturan.mundurKe },
        tx,
      );
      if (!ok) throw Errors.conflictVersion(MSG_VERSI);
      await klaimDal.gantiKoding(k.id, sistem, "dx", dxBaru, tx);
      await klaimDal.gantiKoding(k.id, sistem, "px", pxBaru, tx);
    });
  });

  return detailDto(await muatKlaim(id), actor);
}
