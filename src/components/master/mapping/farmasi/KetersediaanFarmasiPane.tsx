"use client";

import { Pill, Syringe } from "lucide-react";
import { DeretTab } from "@/components/antrean/shared/antreanUi";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useParamUrl } from "@/hooks/useParamUrl";
import { JENIS_FARMASI, type JenisFarmasi } from "@/lib/master/matriks/jenis";
import { PaneMatriks } from "../matriks/PaneMatriks";
import type { SebutanMatriks } from "../matriks/sebutan";
import { useMatriks } from "../matriks/useMatriks";

const LABEL: Record<JenisFarmasi, string> = { obat: "Obat", bmhp: "BMHP" };

const SEBUTAN: Record<JenisFarmasi, SebutanMatriks> = {
  obat: {
    ikon: Pill,
    judul: "Ketersediaan obat",
    deskripsi: "Obat tanpa lokasi tidak muncul saat dokter menulis resep",
    baris: "obat",
    ruangan: "lokasi",
    terisi: "disiapkan",
    cari: "Cari nama, kode, merek, atau penanda seperti HAM",
    lepas: "Obat yang tidak lagi punya lokasi akan hilang dari pencarian resep.",
    katalog: { isi: "Isi katalog obat lebih dulu.", label: "Buka katalog obat", href: "/ehis-master/katalog-obat" },
  },
  bmhp: {
    ikon: Syringe,
    judul: "Ketersediaan BMHP",
    deskripsi: "BMHP tanpa lokasi tidak muncul di order BMHP",
    baris: "BMHP",
    ruangan: "lokasi",
    terisi: "disiapkan",
    cari: "Cari nama, kode, atau merek",
    lepas: "BMHP yang tidak lagi punya lokasi akan hilang dari pencarian order BMHP.",
    katalog: { isi: "Isi katalog BMHP lebih dulu.", label: "Buka katalog BMHP", href: "/ehis-master/katalog-bmhp" },
  },
};

const TAB = JENIS_FARMASI.map((jenis) => ({ value: jenis, label: LABEL[jenis], ikon: SEBUTAN[jenis].ikon }));

export default function KetersediaanFarmasiPane() {
  const muatan = useMatriks("/master/ketersediaan-farmasi");
  const [katalog, setKatalog] = useParamUrl("katalog");
  const jenis = JENIS_FARMASI.find((j) => j === katalog) ?? "obat";

  return (
    <Tabs
      data-accent="emerald"
      value={jenis}
      onValueChange={(pilihan) => setKatalog(pilihan === "obat" ? null : pilihan)}
      activationMode="manual"
      className="min-h-0 min-w-0 flex-1 gap-3"
    >
      <DeretTab label="Katalog farmasi" opsi={TAB} />
      {JENIS_FARMASI.map((j) => (
        <TabsContent key={j} value={j} tabIndex={-1} className="flex min-h-0 min-w-0 flex-col">
          <PaneMatriks muatan={muatan} sebutan={SEBUTAN[j]} jenis={j} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
