// Store data contoh — cetak klaim (C-A17 claim_print). Meniru BFF GET /api/v1/eklaim/klaim/:id/cetak di
// browser: hanya klaim Final/Terkirim; PDF satu halaman sederhana berlabel DATA CONTOH (bukan lembar E-Klaim).

import { ApiError, type BerkasUnduhan } from "@/lib/api/client";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { catat, getKlaimContoh } from "./storeContoh";

/** Teks PDF Type1 Helvetica: hanya ASCII; kurung & garis miring terbalik di-escape. */
const teksPdf = (s: string) => s.replace(/[^\x20-\x7E]/g, "?").replace(/([\\()])/g, "\\$1");

function pdfContoh(k: KlaimDetailDTO): string {
  const baris = [
    "LEMBAR KLAIM - DATA CONTOH (bukan cetakan E-Klaim)",
    `No. SEP ${k.noSep}`,
    `Pasien ${k.pasien.nama} - RM ${k.pasien.noRm}`,
    k.idrg ? `iDRG ${k.idrg.kode}` : "iDRG -",
    k.inacbg ? `INA-CBG ${k.inacbg.kode} - Rp ${k.inacbg.tarif.toLocaleString("id-ID")}` : "INA-CBG -",
    `Tahap ${k.tahap}`,
  ];
  const isi = `BT /F1 12 Tf 56 780 Td 18 TL ${baris.map((b) => `(${teksPdf(b)}) Tj T*`).join(" ")} ET`;
  return [
    "%PDF-1.4",
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
    `4 0 obj<</Length ${isi.length}>>stream\n${isi}\nendstream endobj`,
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
    "trailer<</Root 1 0 R>>",
    "%%EOF",
  ].join("\n");
}

/** C-A17 — cetak klaim (claim_print). */
export function cetakKlaimContoh(id: string): BerkasUnduhan {
  const k = getKlaimContoh(id);
  if (k.tahap !== "Final" && k.tahap !== "Terkirim") {
    throw new ApiError("FORBIDDEN_STATE", "Klaim belum final — cetak klaim tersedia sesudah final klaim", 409);
  }
  catat(k, "claim_print", "ok");
  return { blob: new Blob([pdfContoh(k)], { type: "application/pdf" }), namaFile: `klaim-${k.noSep}.pdf` };
}
