// Store data contoh — validasi No. Register SITB (C-A20 sitb_validate / sitb_invalidate). Meniru BFF
// /api/v1/eklaim/klaim/:id/sitb di memori browser; galat = ApiError berkode sama dengan server.
// • Hanya sebelum final klaim (E2009) dan hanya untuk klaim ber-diagnosa TB A15–A19.
// • Ganti nomor = batalkan validasi lama dulu. SITB tiruan menerima nomor ≥ 6 digit (sama dengan ws.php tiruan).
// • Syarat kesiapan "sitb" dan `bisaFinal` diperbarui seperti hasil hitung ulang server.

import { ApiError } from "@/lib/api/client";
import type { KlaimDetailDTO, ValidasiSitbInput, VersiInput } from "@/lib/schemas/eklaim/klaim";
import { KODER_SESI, catat, cekVersi, getKlaimContoh } from "./storeContoh";

function tahapBisaUbah(k: KlaimDetailDTO) {
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("FORBIDDEN_STATE", "Klaim sudah final — buka final klaim dulu untuk mengubah validasi SITB (E2009)", 409);
  }
}

/** Selaraskan syarat kesiapan "sitb" dengan status SITB klaim (meniru hitung ulang server). */
function aturSyaratSitb(k: KlaimDetailDTO) {
  const s = k.kesiapan.syarat.find((x) => x.kode === "sitb");
  if (s) {
    s.status = !k.sitb.berlaku ? "tidak_berlaku" : k.sitb.nomor ? "lolos" : "kurang";
    s.keterangan = !k.sitb.berlaku
      ? "Bukan diagnosa TB"
      : k.sitb.nomor
        ? "No. Register SITB tervalidasi"
        : "Diagnosa TB (A15–A19) tanpa No. Register SITB tervalidasi (E2066)";
  }
  k.kesiapan.bisaFinal = k.kesiapan.syarat.every((x) => x.status !== "kurang");
}

function selesai(k: KlaimDetailDTO, at: string) {
  aturSyaratSitb(k);
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A20 — validasi No. Register SITB. */
export function validasiSitbContoh(id: string, input: ValidasiSitbInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  tahapBisaUbah(k);
  const nomor = input.nomorRegister.trim();
  if (k.sitb.nomor === nomor) return k;
  if (k.sitb.nomor) {
    throw new ApiError("FORBIDDEN_STATE", `No. Register SITB ${k.sitb.nomor} sudah tervalidasi — batalkan validasinya dulu untuk mengganti nomor`, 409);
  }
  if (!k.sitb.berlaku) {
    throw new ApiError("FORBIDDEN_STATE", "Klaim tidak punya diagnosa TB (A15–A19) — validasi SITB tidak diperlukan", 409);
  }
  if (!/^\d{6,}$/.test(nomor)) {
    const at = catat(k, "sitb_validate", "galat", "E2066");
    k.galat = { kode: "E2066", pesan: "Nomor register SITB tidak valid", kelas: "program", method: "sitb_validate", at };
    k.updatedAt = at;
    throw new ApiError("VALIDATION_ERROR", "E2066 · Nomor register SITB tidak valid — periksa nomor di aplikasi SITB", 422);
  }
  const at = catat(k, "sitb_validate", "ok");
  k.sitb = { ...k.sitb, nomor, validAt: at, validOleh: KODER_SESI };
  if (k.galat?.method === "sitb_validate") k.galat = null;
  return selesai(k, at);
}

/** C-A20 — batal validasi SITB. */
export function batalSitbContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  tahapBisaUbah(k);
  if (!k.sitb.nomor) throw new ApiError("FORBIDDEN_STATE", "Belum ada No. Register SITB yang tervalidasi", 409);
  const at = catat(k, "sitb_invalidate", "ok");
  k.sitb = { ...k.sitb, nomor: null, validAt: null, validOleh: null };
  return selesai(k, at);
}
