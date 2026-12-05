import "server-only";

/**
 * Validasi No. Register SITB — C-A20 `sitb_validate` (C-M33) / `sitb_invalidate` (C-M34). EKL-FR-C5 · EG-16.
 *
 * Aturan:
 * • Hanya sebelum final klaim — sesudah final, E-Klaim menolak perubahan (E2009): buka final klaim dulu.
 * • Validasi hanya untuk klaim ber-diagnosa TB A15–A19 (koding klaim ATAU diagnosa klinis episode), dihitung
 *   ulang di server dari sumber terkini. Batal validasi boleh walau diagnosa TB sudah hilang (salah input).
 * • Nomor disimpan HANYA sesudah E-Klaim menyatakan valid (`response.status`). Respons sukses dengan status
 *   lain → VALIDATION, tidak ada yang disimpan.
 * • Mengganti nomor = batalkan validasi lama dulu (mengikuti alur aplikasi E-Klaim); nomor sama dengan yang sudah
 *   tervalidasi → E-Klaim tidak dipanggil lagi.
 * • Galat kelas tahap → tarik `get_claim_data` dulu (`gagal`, EKL-R11). Sesudah E-Klaim menerima, hasil dicatat
 *   tanpa penjaga versi (E-Klaim = sumber kebenaran).
 * • Validasi SITB tidak mengubah isian `set_claim_data` → tidak memengaruhi deteksi basi.
 */

import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, KlaimTahap } from "@/lib/schemas/eklaim/klaim";
import { tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim, sitbKini } from "./klaimService";
import { panggilTeraudit } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { cekVersi, gagal, konteks, sudahFinalKlaim } from "./langkahKlaim";

/** Status respons `sitb_validate` yang berarti valid (kosong = E-Klaim hanya mengembalikan amplop sukses). */
const STATUS_VALID = new Set(["", "VALID", "SUCCESS", "OK"]);

function tahapBisaUbah(t: KlaimTahap) {
  if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu untuk mengubah validasi SITB (E2009)");
}

// ── C-A20 validasi SITB ─────────────────────────────────────

export async function validasiSitb(
  id: string,
  input: { nomorRegister: string; expectedVersion: number },
  actor: Actor,
): Promise<KlaimDetailDTO> {
  const nomor = input.nomorRegister.trim();
  const awal = await muatKlaim(id);
  cekVersi(awal, input.expectedVersion);
  tahapBisaUbah(tahapDari(awal.tahap));
  if (awal.sitbNomor === nomor) return detailDto(awal, actor);

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, input.expectedVersion);
    tahapBisaUbah(tahapDari(k.tahap));
    if (k.sitbNomor) {
      throw Errors.forbiddenState(`No. Register SITB ${k.sitbNomor} sudah tervalidasi — batalkan validasinya dulu untuk mengganti nomor`);
    }
    const sitb = await sitbKini(k);
    if (!sitb.berlaku) {
      throw Errors.forbiddenState("Klaim tidak punya diagnosa TB (A15–A19) di koding maupun diagnosa klinis — validasi SITB tidak diperlukan");
    }

    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, METHOD.sitbValidate, { nomor_sep: k.noSep, nomor_register_sitb: nomor });
    if (!h.ok) {
      // Teks katalog E2066 bicara soal final; untuk validasi, alasan asli E-Klaim/SITB (mis. nomor tidak ditemukan)
      // yang dibutuhkan koder. Galat kelas tahap tetap lewat jalur tarik di `gagal`.
      const e =
        h.error.jenis === "bisnis" && h.error.kelas !== "tahap" && h.error.pesanAsli
          ? { ...h.error, pesan: `No. Register SITB ditolak — ${h.error.pesanAsli}` }
          : h.error;
      await gagal(k, pc, e, METHOD.sitbValidate);
    } else {
      const status = (h.respons.response?.status ?? "").trim().toUpperCase();
      if (!STATUS_VALID.has(status)) {
        throw Errors.validation(`No. Register SITB ${nomor} tidak dinyatakan valid oleh E-Klaim (status ${status}) — periksa nomor di aplikasi SITB`);
      }
    }
    await klaimDal.updateSinkron(k.id, { sitbNomor: nomor, sitbValidAt: new Date(), sitbValidBy: pc.actorNama, galat: null });
  });
  return detailDto(await muatKlaim(id), actor);
}

// ── C-A20 batal validasi SITB ───────────────────────────────

export async function batalSitb(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  cekVersi(awal, expectedVersion);
  tahapBisaUbah(tahapDari(awal.tahap));
  if (!awal.sitbNomor) throw Errors.forbiddenState("Belum ada No. Register SITB yang tervalidasi");

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, expectedVersion);
    tahapBisaUbah(tahapDari(k.tahap));
    if (!k.sitbNomor) throw Errors.forbiddenState("Belum ada No. Register SITB yang tervalidasi");
    const pc = await konteks(actor, k);
    const h = await panggilTeraudit(pc, METHOD.sitbInvalidate, { nomor_sep: k.noSep });
    if (!h.ok) await gagal(k, pc, h.error, METHOD.sitbInvalidate);
    await klaimDal.updateSinkron(k.id, { sitbNomor: null, sitbValidAt: null, sitbValidBy: null, galat: null });
  });
  return detailDto(await muatKlaim(id), actor);
}
