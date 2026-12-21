"use client";

// QC & Manajemen Laboratorium — 6 bagian (Internal QC · Register · Reagen · Kalibrasi · EQA · Laporan)
// dalam Tabs shadcn varian pil (beda dari tab garis halaman di atasnya). Satu baris, bergulir di wadah
// sempit; tab terpilih digulir ke tampilan. Bagian disimpan di URL (?sub=) → aktivasi MANUAL (panah =
// pindah fokus, Enter/Spasi = pilih) agar menjelajah tab tak mengganti URL berkali-kali.
// Isi tiap bagian = pane eksisting (data contoh, belum ada backend).

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Award, BarChart3, BeakerIcon, BookOpen, Package2, Wrench, type LucideIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

import InternalQCPane from "./manajemen/InternalQCPane";
import RegisterPane from "./manajemen/RegisterPane";
import ReagenPane from "./manajemen/ReagenPane";
import KalibrasiPane from "./manajemen/KalibrasiPane";
import EQAPane from "./manajemen/EQAPane";
import LaporanPane from "./manajemen/LaporanPane";

interface Bagian {
  id: string;
  label: string;
  ikon: LucideIcon;
  ket: string;
  acuan: string;
  Pane: () => ReactNode;
}

const BAGIAN: Bagian[] = [
  { id: "qc", label: "Internal QC", ikon: BeakerIcon, ket: "Grafik Levey-Jennings dan aturan Westgard per analit", acuan: "ISO 15189 §7.3.7.2", Pane: InternalQCPane },
  { id: "register", label: "Register pemeriksaan", ikon: BookOpen, ket: "Volume pemeriksaan dan statistik waktu layanan", acuan: "PMK 43/2013", Pane: RegisterPane },
  { id: "reagen", label: "Reagen", ikon: Package2, ket: "Stok, nomor lot, dan tanggal kedaluwarsa reagen", acuan: "ISO 15189 §6.6", Pane: ReagenPane },
  { id: "kalibrasi", label: "Kalibrasi alat", ikon: Wrench, ket: "Jadwal, log, dan status kalibrasi alat", acuan: "ISO 15189 §6.5", Pane: KalibrasiPane },
  { id: "eqa", label: "EQA / PME", ikon: Award, ket: "Pemantapan mutu eksternal (uji profisiensi)", acuan: "ISO 15189 §7.3.7.3", Pane: EQAPane },
  { id: "laporan", label: "Laporan bulanan", ikon: BarChart3, ket: "Laporan untuk manajemen RS dan Dinas Kesehatan", acuan: "SNARS AP 5", Pane: LaporanPane },
];

export default function LabManajemenTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const subUrl = params.get("sub");
  const aktif = BAGIAN.some((b) => b.id === subUrl) ? (subUrl as string) : "qc";
  const listRef = useRef<HTMLDivElement>(null);

  function pilih(v: string) {
    const sp = new URLSearchParams(params.toString());
    if (v === "qc") sp.delete("sub"); else sp.set("sub", v);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Tab terpilih selalu terlihat di baris yang bergulir (hanya menggulir daftar tab, bukan halaman).
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-state="active"]');
    el?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" } as ScrollIntoViewOptions);
  }, [aktif]);

  return (
    <Tabs value={aktif} onValueChange={pilih} activationMode="manual" className="gap-3">
      <TabsList
        ref={listRef}
        aria-label="Bagian QC dan manajemen laboratorium"
        className="h-8 w-full justify-start overflow-x-auto bg-slate-200/60 [scrollbar-width:none]"
      >
        {BAGIAN.map(({ id, label, ikon: Ikon }) => (
          <TabsTrigger key={id} value={id} className="h-full flex-none px-2.5 text-xs data-[state=active]:text-sky-800">
            <Ikon aria-hidden="true" className="size-3.5" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>

      {BAGIAN.map(({ id, label, ikon: Ikon, ket, acuan, Pane }) => (
        <TabsContent key={id} value={id}>
          <div className="flex flex-col gap-3">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-sky-100 text-sky-700">
                <Ikon className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
                <p className="text-[11px] text-muted-foreground">{ket}</p>
              </div>
              <Badge variant="outline" className="h-5 rounded-md bg-white text-[10px] font-medium text-slate-600">{acuan}</Badge>
              <Badge className="h-5 rounded-md bg-amber-50 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200 ring-inset">Data contoh</Badge>
            </header>
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 sm:p-4">
              <Pane />
            </div>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
