// Store data contoh — final klaim (C-A12 claim_final / reedit_claim). Meniru BFF
// /api/v1/eklaim/klaim/:id/{final,reedit} di memori browser; galat = ApiError berkode sama dengan server.
// • Final hanya dari INA-CBG final; gerbang kesiapan, hasil yang bisa di-grouping, dan data tidak basi
//   diperiksa seperti di server (EKL-R14).
// • Buka final hanya sebelum terkirim (E2039); status kirim kembali "belum".

import { ApiError } from "@/lib/api/client";
import type { KlaimDetailDTO, VersiInput } from "@/lib/schemas/eklaim/klaim";
import { KODER_SESI, catat, cekVersi, getKlaimContoh } from "./storeContoh";

function selesai(k: KlaimDetailDTO, at: string) {
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A12 — final klaim (claim_final). */
export function finalKlaimContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap === "Final" || k.tahap === "Terkirim") throw new ApiError("CONFLICT", "Klaim sudah final", 409);
  if (k.tahap !== "InacbgFinal") throw new ApiError("E2017", "iDRG dan INA-CBG harus final dulu sebelum final klaim", 422);
  for (const h of [k.idrg, k.inacbg]) {
    if (!h?.valid) throw new ApiError("E2063", `Hasil ${h?.sistem === "idrg" ? "iDRG" : "INA-CBG"} ${h?.kode ?? ""} tidak bisa di-grouping`, 422);
  }
  if (k.basi.ya) throw new ApiError("CONFLICT", "Data EHIS berubah sesudah data klaim dikirim — kirim ulang data klaim dulu, lalu final klaim", 409);
  if (!k.kesiapan.bisaFinal) {
    const kurang = k.kesiapan.syarat.filter((s) => s.status === "kurang").map((s) => s.keterangan);
    throw new ApiError("FORBIDDEN_STATE", `Syarat final klaim belum terpenuhi: ${kurang.join("; ")}`, 409);
  }
  const at = catat(k, "claim_final", "ok");
  k.tahap = "Final";
  k.koder = KODER_SESI;
  return selesai(k, at);
}

/** C-A12 — buka final klaim (reedit_claim): hanya sebelum terkirim. */
export function reeditKlaimContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap === "Terkirim") throw new ApiError("E2039", "Klaim sudah terkirim — final klaim tidak bisa dibuka dari EHIS", 409);
  if (k.tahap !== "Final") throw new ApiError("CONFLICT", "Klaim belum final", 409);
  const at = catat(k, "reedit_claim", "ok");
  k.tahap = "InacbgFinal";
  k.kirim = { status: "belum", kemkesAt: null, bpjsAt: null, keterangan: null };
  return selesai(k, at);
}
