// Lencana asal nilai konfigurasi E-Klaim: tabel konfigurasi (diubah dari halaman ini) · env server (bootstrap,
// berlaku sampai ditimpa dari halaman ini) · kosong.

import type { SumberNilai } from "@/lib/schemas/eklaim/klaimInput";
import { BadgeNada } from "../shared/klaimUi";

const LABEL: Record<SumberNilai, { tone: "teal" | "slate" | "amber"; teks: string }> = {
  konfigurasi: { tone: "teal", teks: "Diatur di halaman ini" },
  env: { tone: "slate", teks: "Dari env server" },
  kosong: { tone: "amber", teks: "Belum diatur" },
};

export function LabelSumber({ sumber }: { sumber: SumberNilai }) {
  const l = LABEL[sumber];
  return <BadgeNada tone={l.tone}>{l.teks}</BadgeNada>;
}
