import "server-only";

/**
 * Final klaim — C-A12 `claim_final` (C-M20) / `reedit_claim` (C-M21). EKL-FR-E1/E2 · EKL-R14.
 *
 * Aturan:
 * • Final hanya dari InacbgFinal (iDRG & INA-CBG terkunci). Gerbang kepatuhan dihitung ULANG di server dari
 *   sumber terkini, di dalam kunci SEP (`gerbangKini`) — kesiapan di layar bisa sudah usang: SEP terbit,
 *   kunjungan selesai, invoice Final & bertarif, identitas pasien, SITB untuk TB, lalu mulai bulan wajib RME:
 *   resume ber-TTE, NIK Dukcapil, Encounter SATUSEHAT (sebelumnya peringatan saja).
 * • Isian sumber berubah sejak data klaim dikirim (hash beda) = basi → ditolak + ditandai, walau penanda
 *   `basi` tersimpan belum diperbarui.
 * • Hasil iDRG & INA-CBG terakhir harus bisa di-grouping: E-Klaim dev menerima final INA-CBG untuk hasil `X…`
 *   (teruji 2026-12-05), dan tahap bisa datang dari Tarik — jadi EHIS memeriksanya sendiri. Hasil valid bertarif
 *   0 (tarif tak terbaca) juga ditolak.
 * • `coder_nik` = NIK pegawai akun login (verifikator). E2006 = NIK belum terdaftar di E-Klaim.
 * • Buka final hanya dari Final; status kirim dikembalikan ke "belum" dan entri antrean kirim yang menunggu
 *   dibatalkan (EG-33) — ditolak bila entri sedang dikirim.
 *   Sesudah terkirim E-Klaim menolak (E2039) — revisi klaim mengikuti prosedur BPJS (C-SM).
 * • Galat kelas tahap → tarik `get_claim_data` dulu (`gagal`, EKL-R11). Sesudah E-Klaim menerima, hasil
 *   dicatat tanpa penjaga versi (E-Klaim = sumber kebenaran).
 */

import type { Actor } from "@/lib/auth/actor";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import * as antreanDal from "@/lib/dal/eklaim/antreanDal";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, KlaimTahap } from "@/lib/schemas/eklaim/klaim";
import { tarifTakTerbaca } from "./groupingMapper";
import { tahapDari } from "./klaimMapper";
import { ALASAN_BASI, detailDto, gerbangKini, muatKlaim, wajibNikKoder } from "./klaimService";
import { panggilTeraudit } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { cekVersi, gagal, konteks } from "./langkahKlaim";

const NAMA = { idrg: "iDRG", inacbg: "INA-CBG" } as const;

function tahapBisaFinal(t: KlaimTahap) {
  if (t === "Final" || t === "Terkirim") throw Errors.forbiddenState("Klaim sudah final");
  if (t !== "InacbgFinal") throw Errors.forbiddenState("iDRG dan INA-CBG harus final dulu sebelum final klaim (E2017)");
}

function tahapBisaBuka(t: KlaimTahap) {
  if (t === "Terkirim") {
    throw Errors.forbiddenState(
      "Klaim sudah terkirim ke pusat data — final klaim tidak bisa dibuka dari EHIS (E2039). Revisi klaim mengikuti prosedur BPJS",
    );
  }
  if (t !== "Final") throw Errors.forbiddenState("Klaim belum final — tidak ada yang perlu dibuka");
}

/** Gerbang final klaim (EKL-R14) — dipanggil di dalam kunci SEP, sebelum E-Klaim. */
async function periksaGerbang(k: KlaimRow) {
  if (!k.dataDikirimAt || !k.dataHash) {
    throw Errors.forbiddenState("Data klaim belum pernah tersimpan di E-Klaim — kirim data klaim dulu");
  }
  const runs = await klaimDal.listGrouping([k.id]);
  for (const sistem of ["idrg", "inacbg"] as const) {
    const akhir = runs.filter((r) => r.sistem === sistem).at(-1);
    if (!akhir) throw Errors.forbiddenState(`Klaim belum punya hasil grouping ${NAMA[sistem]} — tekan Tarik untuk menyelaraskan dengan E-Klaim`);
    if (!akhir.valid) {
      throw Errors.validation(
        `Hasil ${NAMA[sistem]} ${akhir.kodeHasil} tidak bisa di-grouping — buka kunci ${NAMA[sistem]}, perbaiki koding, lalu grouping ulang (E2063)`,
      );
    }
    if (tarifTakTerbaca(akhir)) {
      throw Errors.validation(`Hasil ${NAMA[sistem]} ${akhir.kodeHasil} tercatat bertarif Rp 0 — tekan Tarik untuk membaca ulang tarif dari E-Klaim`);
    }
  }

  const g = await gerbangKini(k);
  if (g.hash !== k.dataHash) {
    await klaimDal.updateSistem(k.id, { basi: true, basiAlasan: ALASAN_BASI });
    throw Errors.conflict("Data EHIS berubah sesudah data klaim dikirim — kirim ulang data klaim dulu, lalu final klaim");
  }
  if (!g.kesiapan.bisaFinal) {
    const kurang = g.kesiapan.syarat.filter((s) => s.status === "kurang");
    throw new AppError("FORBIDDEN_STATE", `Syarat final klaim belum terpenuhi: ${kurang.map((s) => s.keterangan).join("; ")}`, {
      kesiapan: g.kesiapan,
    });
  }
}

// ── C-A12 final klaim ───────────────────────────────────────

export async function finalKlaim(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  cekVersi(awal, expectedVersion);
  tahapBisaFinal(tahapDari(awal.tahap));
  const nik = await wajibNikKoder(actor);

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, expectedVersion);
    tahapBisaFinal(tahapDari(k.tahap));
    await periksaGerbang(k);
    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, METHOD.claimFinal, { nomor_sep: k.noSep, coder_nik: nik });
    if (!h.ok) await gagal(k, pc, h.error, METHOD.claimFinal);
    await klaimDal.updateSinkron(k.id, { tahap: "Final", finalAt: new Date(), finalBy: pc.actorNama, galat: null });
  });
  return detailDto(await muatKlaim(id), actor);
}

// ── C-A12 buka final klaim ──────────────────────────────────

export async function reeditKlaim(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  cekVersi(awal, expectedVersion);
  tahapBisaBuka(tahapDari(awal.tahap));

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, expectedVersion);
    tahapBisaBuka(tahapDari(k.tahap));
    const antre = await antreanDal.findAktifByKlaim(k.id);
    if (antre?.status === "diproses") throw Errors.conflict("Klaim sedang dikirim oleh antrean — tunggu selesai lalu muat ulang");
    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, METHOD.reeditClaim, { nomor_sep: k.noSep });
    if (!h.ok) await gagal(k, pc, h.error, METHOD.reeditClaim);
    await klaimDal.updateSinkron(k.id, {
      tahap: "InacbgFinal",
      finalAt: null,
      finalBy: null,
      kirimStatus: "belum",
      kirimKeterangan: null,
      galat: null,
    });
    if (antre) {
      await antreanDal.ubah(antre.id, ["menunggu"], {
        status: "dibatalkan",
        selesaiAt: new Date(),
        dibatalkanOleh: pc.actorNama,
        keterangan: "Final klaim dibuka kembali — pengiriman tidak berlaku",
      });
    }
  });
  return detailDto(await muatKlaim(id), actor);
}
