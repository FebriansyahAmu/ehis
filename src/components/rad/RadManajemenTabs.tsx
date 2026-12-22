"use client";

// QC & Manajemen Radiologi — 5 bagian (QC pesawat · Register · Log dosis · EQA/phantom · Laporan) dalam
// Tabs shadcn varian pil (beda dari tab garis halaman di atasnya). Satu baris, bergulir di wadah sempit;
// tab terpilih digulir ke tampilan. Bagian disimpan di URL (?sub=) → aktivasi MANUAL (panah = pindah
// fokus, Enter/Spasi = pilih). Isi tiap bagian = pane eksisting; lencana menyebut asal datanya
// (Register = order nyata, lainnya masih data contoh).

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, ClipboardList, FileText, FlaskConical, Wrench, type LucideIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";

import QCPane from "./manajemen/QCPane";
import RegisterPane from "./manajemen/RegisterPane";
import DosisPane from "./manajemen/DosisPane";
import EQAPane from "./manajemen/EQAPane";
import LaporanPane from "./manajemen/LaporanPane";

type Asal = "contoh" | "nyata" | "nonaktif";

const ASAL: Record<Asal, { label: string; badge: string }> = {
  nyata: { label: "Data order", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  contoh: { label: "Data contoh", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  nonaktif: { label: "Belum diaktifkan", badge: "bg-slate-50 text-slate-700 ring-slate-200" },
};

interface Bagian {
  id: string;
  label: string;
  ikon: LucideIcon;
  ket: string;
  acuan: string;
  asal: Asal;
  Pane: () => ReactNode;
}

const BAGIAN: Bagian[] = [
  { id: "register", label: "Register pemeriksaan", ikon: ClipboardList, ket: "Volume pemeriksaan per hari, alat, dan unit pengirim", acuan: "PMK 1014/2008", asal: "nyata", Pane: RegisterPane },
  { id: "dosis", label: "Log dosis", ikon: Activity, ket: "Dosis radiasi pasien dibanding nilai acuan (DRL)", acuan: "BAPETEN 2/2018", asal: "contoh", Pane: DosisPane },
  { id: "qc", label: "QC pesawat", ikon: Wrench, ket: "Jadwal kalibrasi dan uji kesesuaian pesawat sinar-X", acuan: "BAPETEN 2/2018", asal: "nonaktif", Pane: QCPane },
  { id: "eqa", label: "EQA / phantom", ikon: FlaskConical, ket: "Uji phantom dan pemantapan mutu eksternal", acuan: "IAEA HH-19", asal: "contoh", Pane: EQAPane },
  { id: "laporan", label: "Laporan bulanan", ikon: FileText, ket: "Indikator mutu dan laporan untuk manajemen RS", acuan: "PMK 24/2020", asal: "contoh", Pane: LaporanPane },
];
const AWAL = BAGIAN[0].id;

export default function RadManajemenTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const subUrl = params.get("sub");
  const aktif = BAGIAN.find((b) => b.id === subUrl)?.id ?? AWAL;
  const listRef = useRef<HTMLDivElement>(null);

  function pilih(v: string) {
    const sp = new URLSearchParams(params.toString());
    if (v === AWAL) sp.delete("sub"); else sp.set("sub", v);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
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
        aria-label="Bagian QC dan manajemen radiologi"
        className="h-8 w-full justify-start overflow-x-auto bg-slate-200/60 [scrollbar-width:none]"
      >
        {BAGIAN.map(({ id, label, ikon: Ikon }) => (
          <TabsTrigger key={id} value={id} className="h-full flex-none px-2.5 text-xs data-[state=active]:text-teal-800">
            <Ikon aria-hidden="true" className="size-3.5" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>

      {BAGIAN.map(({ id, ket, acuan, asal, Pane }) => (
        <TabsContent key={id} value={id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <p className="min-w-0 flex-1 basis-56 text-xs text-muted-foreground">{ket}</p>
            <Badge variant="outline" className="h-5 rounded-md bg-white text-[10px] font-medium text-slate-600">{acuan}</Badge>
            <Badge className={cn("h-5 rounded-md text-[10px] font-medium ring-1 ring-inset", ASAL[asal].badge)}>{ASAL[asal].label}</Badge>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 sm:p-4">
            <Pane />
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
