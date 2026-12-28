"use client";

import { Activity } from "lucide-react";
import { PaneMatriks } from "../matriks/PaneMatriks";
import type { SebutanMatriks } from "../matriks/sebutan";
import { useMatriks } from "../matriks/useMatriks";

const SEBUTAN: SebutanMatriks = {
  ikon: Activity,
  judul: "Layanan unit",
  deskripsi: "Tindakan, pemeriksaan laboratorium, dan radiologi yang dikerjakan di tiap ruangan",
  baris: "layanan",
  ruangan: "ruangan",
  terisi: "dikerjakan",
  cari: "Cari nama atau kode layanan",
  lepas: "Layanan ini tidak lagi tercatat dikerjakan di ruangan tersebut.",
  katalog: { isi: "Isi katalog tindakan, laboratorium, atau radiologi lebih dulu.", label: "Buka katalog tindakan", href: "/ehis-master/katalog-tindakan" },
};

export default function LayananUnitPane() {
  return <PaneMatriks muatan={useMatriks("/master/layanan-unit")} sebutan={SEBUTAN} />;
}
