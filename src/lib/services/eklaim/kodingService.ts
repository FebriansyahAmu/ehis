import "server-only";

/**
 * Koding klaim — C-A06 simpan koding iDRG (`idrg_diagnosa_set` C-M05 + `idrg_procedure_set` C-M07).
 *
 * Aturan:
 * • Koding hanya pada tahap Draft / IdrgGrouped; sesudah iDRG final → re-edit dulu (E2011).
 * • Kode divalidasi ke referensi E-Klaim (C-A19, cache 24 jam) — deskripsi disimpan sebagai snapshot,
 *   bukan diambil dari klien. Kode tak dikenal → VALIDATION dengan daftar lengkap kode yang salah.
 * • Notasi dibangun server (C-T5): `A#B` (diagnosa pertama = utama) · `X+2#Y` · daftar kosong = `#`.
 * • Versi diperiksa ULANG di dalam kunci SEP sebelum memanggil E-Klaim — dua simpan serentak tidak bisa
 *   sama-sama menulis ke E-Klaim lalu salah satunya ditolak DB (E-Klaim & DB tetap selaras).
 * • Isi kode tidak berubah (urutan, kode, jumlah sama) → E-Klaim tidak dipanggil; hanya metadata (sumber
 *   klinis) yang diperbarui. Berubah → hasil grouping iDRG gugur (IdrgGrouped → Draft).
 * • Diagnosa sukses tetapi prosedur gagal → DB mengikuti E-Klaim (diagnosa baru tersimpan) TANPA menaikkan
 *   versi, galat dicatat, lalu dilempar → koder cukup menekan Simpan lagi (versi lama masih berlaku).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction } from "@/lib/db/prisma";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { BarisKodingBaru } from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import type { SimpanKodingInputParsed } from "@/lib/schemas/eklaim/klaimInput";
import { resolveActorNama } from "@/lib/services/actorName";
import { indeksTahap, tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim } from "./klaimService";
import { galatDto, galatKeAppError, modeKlaim, panggilTeraudit, type KonteksPanggil } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { resolveKode } from "./referensiService";

type Jenis = "dx" | "px";

interface KodeTervalidasi {
  ref: ReferensiKodeDTO;
  jumlah: number;
  sumberKlinis: string | null;
}

const LABEL_SISTEM: Record<Jenis, string> = { dx: "ICD-10-IM", px: "ICD-9-CM-IM" };

/** Notasi E-Klaim C-T5. Daftar kosong = `#` (hapus semua) — "" berarti "tanpa perubahan". */
function notasi(daftar: KodeTervalidasi[], jenis: Jenis): string {
  if (daftar.length === 0) return "#";
  return daftar.map((d) => (jenis === "px" && d.jumlah > 1 ? `${d.ref.kode}+${d.jumlah}` : d.ref.kode)).join("#");
}

/** Tanda isi (urutan + kode + jumlah) — sama = E-Klaim tidak perlu dipanggil. */
const tanda = (rows: { kode: string; jumlah: number }[]) => rows.map((r) => `${r.kode}+${r.jumlah}`).join("#");

/** Setting ke-N untuk prosedur berulang (null bila kode hanya sekali) — notasi `#` kode berulang. */
function grupSetting(daftar: KodeTervalidasi[], i: number): number | null {
  const kode = daftar[i].ref.kode;
  if (daftar.filter((d) => d.ref.kode === kode).length < 2) return null;
  return daftar.slice(0, i + 1).filter((d) => d.ref.kode === kode).length;
}

async function validasi(input: SimpanKodingInputParsed, actor: Actor): Promise<Record<Jenis, KodeTervalidasi[]>> {
  const periksa = (jenis: Jenis, daftar: SimpanKodingInputParsed["diagnosa"]) =>
    Promise.all(
      daftar.map(async (d) => ({
        kode: d.kode,
        ref: await resolveKode("idrg", jenis, d.kode, actor),
        jumlah: jenis === "dx" ? 1 : d.jumlah,
        sumberKlinis: d.sumberKlinis,
      })),
    );
  const [dx, px] = await Promise.all([periksa("dx", input.diagnosa), periksa("px", input.prosedur)]);
  const takDikenal = [...dx.map((d) => ({ ...d, jenis: "dx" as const })), ...px.map((d) => ({ ...d, jenis: "px" as const }))].filter((d) => !d.ref);
  if (takDikenal.length > 0) {
    throw Errors.validation(
      `Kode tidak dikenal E-Klaim: ${takDikenal.map((d) => `${d.kode} (${LABEL_SISTEM[d.jenis]})`).join(", ")}`,
      { kodeTakDikenal: takDikenal.map((d) => ({ jenis: d.jenis, kode: d.kode })) },
    );
  }
  const ok = (rows: typeof dx): KodeTervalidasi[] => rows.map((r) => ({ ref: r.ref!, jumlah: r.jumlah, sumberKlinis: r.sumberKlinis }));
  return { dx: ok(dx), px: ok(px) };
}

function tolakTahap(tahap: ReturnType<typeof tahapDari>): never {
  if (indeksTahap(tahap) >= indeksTahap("Final")) {
    throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk mengubah koding (E2009)");
  }
  throw Errors.forbiddenState("iDRG sudah final — re-edit iDRG dulu untuk mengubah koding (E2011)");
}

/** C-A06 — simpan koding iDRG ke E-Klaim, lalu cerminkan di `eklaim.koding`. */
export async function simpanKodingIdrg(id: string, input: SimpanKodingInputParsed, actor: Actor): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  if (awal.version !== input.expectedVersion) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
  const tahapAwal = tahapDari(awal.tahap);
  if (tahapAwal !== "Draft" && tahapAwal !== "IdrgGrouped") tolakTahap(tahapAwal);

  // Validasi kode di luar kunci (bisa memanggil pencarian E-Klaim; tidak mengubah apa pun).
  const kode = await validasi(input, actor);
  const actorNama = await resolveActorNama(actor);

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    if (k.version !== input.expectedVersion) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
    const tahap = tahapDari(k.tahap);
    if (tahap !== "Draft" && tahap !== "IdrgGrouped") tolakTahap(tahap);

    const lama = (await klaimDal.listKoding(k.id)).filter((r) => r.sistem === "idrg");
    const lamaJenis = (jenis: Jenis) => lama.filter((r) => r.jenis === jenis);
    const berubah = (jenis: Jenis) =>
      tanda(lamaJenis(jenis).map((r) => ({ kode: r.kode, jumlah: r.jumlah }))) !== tanda(kode[jenis].map((d) => ({ kode: d.ref.kode, jumlah: d.jumlah })));

    const baris = (jenis: Jenis): BarisKodingBaru[] =>
      kode[jenis].map((d, i) => {
        // Penulis awal dipertahankan bila kode yang sama sudah ada sebelumnya.
        const sebelumnya = lamaJenis(jenis).find((r) => r.kode === d.ref.kode);
        return {
          urutan: i + 1,
          kode: d.ref.kode,
          deskripsi: d.ref.deskripsi,
          jumlah: d.jumlah,
          grupSetting: jenis === "px" ? grupSetting(kode.px, i) : null,
          sumberKlinis: d.sumberKlinis,
          // iDRG: kode IM tanpa padanan INA-CBG — perkiraan dari referensi, dipastikan saat import (E2101).
          imTidakBerlaku: !d.ref.berlakuInacbg,
          authorNama: sebelumnya ? sebelumnya.authorNama : actorNama,
          authorPegawaiId: sebelumnya ? sebelumnya.authorPegawaiId : actor.pegawaiId,
        };
      });

    const pc: KonteksPanggil = { actor, actorNama, klaimId: k.id, noSep: k.noSep, klaimMode: modeKlaim(k.mode) };
    const ubahDx = berubah("dx");
    const ubahPx = berubah("px");

    // Tanpa perubahan isi → cukup metadata (sumber klinis), E-Klaim & hasil grouping tidak tersentuh.
    if (!ubahDx && !ubahPx) {
      await transaction(async (tx) => {
        const ok = await klaimDal.updateGuarded(k.id, input.expectedVersion, { koderNama: actorNama, koderUserId: actor.userId }, tx);
        if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
        await klaimDal.gantiKoding(k.id, "idrg", "dx", baris("dx"), tx);
        await klaimDal.gantiKoding(k.id, "idrg", "px", baris("px"), tx);
      });
      return;
    }

    // E-Klaim dulu, di luar transaksi DB (EKL-R4). Diagnosa → prosedur (urutan manual E-Klaim).
    if (ubahDx) {
      const h = await panggilTeraudit(pc, METHOD.idrgDiagnosaSet, { diagnosa: notasi(kode.dx, "dx") }, { nomor_sep: k.noSep });
      if (!h.ok) {
        await klaimDal.updateSistem(k.id, { galat: galatDto(h.error, METHOD.idrgDiagnosaSet) });
        throw galatKeAppError(h.error, METHOD.idrgDiagnosaSet);
      }
    }
    if (ubahPx) {
      const h = await panggilTeraudit(pc, METHOD.idrgProcedureSet, { procedure: notasi(kode.px, "px") }, { nomor_sep: k.noSep });
      if (!h.ok) {
        // Diagnosa sudah tersimpan di E-Klaim (bila berubah) — DB harus mengikuti sebelum galat dilempar.
        if (!ubahDx) {
          await klaimDal.updateSistem(k.id, { galat: galatDto(h.error, METHOD.idrgProcedureSet) });
          throw galatKeAppError(h.error, METHOD.idrgProcedureSet);
        }
        const g = galatKeAppError(h.error, METHOD.idrgProcedureSet);
        await transaction(async (tx) => {
          await klaimDal.gantiKoding(k.id, "idrg", "dx", baris("dx"), tx);
          await klaimDal.updateSistem(k.id, { galat: galatDto(h.error, METHOD.idrgProcedureSet), tahap: "Draft" }, tx);
        });
        throw new AppError(g.code, `Diagnosa iDRG tersimpan, tetapi prosedur gagal — ${g.message}. Tekan Simpan lagi.`, g.details);
      }
    }

    await transaction(async (tx) => {
      const ok = await klaimDal.updateGuarded(
        k.id,
        input.expectedVersion,
        // Koding berubah → hasil grouping iDRG di E-Klaim gugur (C-SM IdrgGrouped → Draft).
        { koderNama: actorNama, koderUserId: actor.userId, galat: null, tahap: "Draft" },
        tx,
      );
      if (!ok) throw Errors.conflictVersion("Klaim telah diubah pengguna lain — muat ulang");
      await klaimDal.gantiKoding(k.id, "idrg", "dx", baris("dx"), tx);
      await klaimDal.gantiKoding(k.id, "idrg", "px", baris("px"), tx);
    });
  });

  return detailDto(await muatKlaim(id), actor);
}
