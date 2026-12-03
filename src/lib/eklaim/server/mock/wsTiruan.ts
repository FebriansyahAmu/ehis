import "server-only";

/**
 * ws.php TIRUAN — menerima body TERENKRIPSI persis seperti E-Klaim (C-T2), mendekripsi dengan kunci yang
 * sama, menjalankan penangan tiruan, lalu menjawab blok BEGIN/END terenkripsi (C-T3). Dengan begitu mode
 * `mock` tetap menguji enkripsi, signature, amplop, dan validasi Zod — hanya hop jaringan yang diganti.
 *
 * Kunci salah → jawaban plaintext galat seperti E-Klaim saat signature tidak cocok.
 */

import { bungkusBlok, dekripsi, enkripsi, EklaimCryptoError, kunciDariHex } from "../crypto";
import { layaniTiruan } from "./handlersTiruan";

/** Latensi buatan kecil agar UI menampilkan keadaan "memproses" seperti server sungguhan. */
const LATENSI_MS = 120;

export async function wsTiruan(body: string, kunciHex: string): Promise<string> {
  await new Promise((r) => setTimeout(r, LATENSI_MS));
  const kunci = kunciDariHex(kunciHex);

  let permintaan: { metadata?: Record<string, unknown>; data?: Record<string, unknown> };
  try {
    permintaan = JSON.parse(dekripsi(body, kunci));
  } catch (e) {
    const sig = e instanceof EklaimCryptoError && e.jenis === "SIGNATURE_NOT_MATCH";
    return JSON.stringify({
      metadata: { code: 400, message: sig ? "SIGNATURE_NOT_MATCH" : "Invalid request format", error_no: sig ? "E2031" : "E2099" },
    });
  }

  const meta = permintaan.metadata ?? {};
  const jawaban = layaniTiruan(String(meta.method ?? ""), permintaan.data ?? {}, meta);
  return bungkusBlok(enkripsi(JSON.stringify(jawaban), kunci));
}
