"use client";

// Tombol "Unduh PDF klaim" (C-A17 claim_print) di kepala ruang kerja — hanya untuk klaim Final/Terkirim.
// • PDF diambil dari E-Klaim lewat server lalu DIUNDUH, tidak dibuka di bingkai halaman: CSP aplikasi
//   (frame-ancestors/object-src 'none') membuat pratinjau PDF tersemat tidak andal. PDF tidak disimpan di EHIS.
// • Tiap unduhan tercatat di log akses rekam medis (server). Selama menyiapkan: aria-disabled (tetap bisa
//   difokus) + label berubah; hasil (berhasil/gagal) diumumkan lewat live region halaman (`umumkan`).
// • 409 dari server = tahap klaim berbeda dengan E-Klaim (sudah ditarik server) → muat ulang klaim.
// Komponen shadcn: Button · Spinner.

import { useState } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { unduhPdfKlaim } from "@/lib/api/eklaim/klaim";
import { unduhBlob } from "@/lib/eklaim/exportUtils";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { pesanGalat } from "../shared/klaimUi";

export default function CetakKlaimTombol({
  klaim,
  umumkan,
  onMuatUlang,
}: {
  klaim: KlaimDetailDTO;
  umumkan: (teks: string) => void;
  onMuatUlang: () => void;
}) {
  const [proses, setProses] = useState(false);
  if (klaim.tahap !== "Final" && klaim.tahap !== "Terkirim") return null;

  const unduh = async () => {
    if (proses) return;
    setProses(true);
    try {
      const { blob, namaFile } = await unduhPdfKlaim(klaim.id);
      unduhBlob(namaFile ?? `klaim-${klaim.noSep}.pdf`, blob);
      toast.success("PDF klaim diunduh", `SEP ${klaim.noSep} — lembar klaim dari E-Klaim`);
      umumkan("PDF klaim diunduh");
    } catch (err) {
      const pesan = pesanGalat(err);
      toast.error("Cetak klaim gagal", pesan);
      umumkan(`Cetak klaim gagal: ${pesan}`);
      if (err instanceof ApiError && err.status === 409) onMuatUlang();
    } finally {
      setProses(false);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="xs"
      onClick={() => void unduh()}
      aria-disabled={proses || undefined}
      className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-70"
    >
      {proses ? <Spinner aria-hidden="true" className="size-3" /> : <FileDown aria-hidden="true" />}
      {proses ? "Menyiapkan PDF…" : "Unduh PDF klaim"}
    </Button>
  );
}
