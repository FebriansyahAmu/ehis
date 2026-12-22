"use client";

// Tab "Riwayat" — pemeriksaan radiologi pasien sebelum/selain order ini, untuk pembanding saat membaca.
// Laporan dimuat saat baris dibuka (isi rekam medis tidak diambil sebelum diperlukan).
// Komponen shadcn: Collapsible · Badge · Skeleton · Button.

import { useEffect, useState } from "react";
import { AlertTriangle, ChevronDown, ExternalLink, History, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import type { DataCetakRad } from "@/components/cetakan/hasilRadiologi/HasilRadiologiDialog";
import { ApiError } from "@/lib/api/client";
import { getRadResult } from "@/lib/api/rad/radResult";
import type { RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { cn } from "@/lib/ui/utils";
import { KodeModalitas } from "../landing/DeretModalitas";
import { TAHAP, toRadItem } from "../landing/radLanding";
import { Kosong } from "./AkuisisiPane";
import { IsiLaporan } from "./ekspertise/LaporanRilis";
import { fmtWaktu, type DetailRad, type RiwayatRad } from "./radDetail";

export function RiwayatPane({ detail, riwayat, buka, onBuka, onCetak, onMuatUlang }: {
  detail: DetailRad;
  riwayat: RiwayatRad;
  /** Order yang sedang dibuka laporannya. */
  buka: string | null;
  onBuka: (id: string | null) => void;
  onCetak: (d: DataCetakRad) => void;
  onMuatUlang: () => void;
}) {
  const [lingkup, setLingkup] = useState<"semua" | "sama">("semua");

  if (riwayat === null) {
    return <div aria-busy="true" aria-label="Memuat riwayat" className="mx-auto flex max-w-4xl flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;
  }
  if (riwayat === "galat") {
    return (
      <Kosong judul="Riwayat gagal dimuat" ikon={AlertTriangle}>
        <Button variant="outline" size="xs" className={cn(SENTUH, "mt-1 bg-white")} onClick={onMuatUlang}>Coba lagi</Button>
      </Kosong>
    );
  }
  if (riwayat.length === 0) {
    return <Kosong judul="Belum ada pemeriksaan lain" ikon={History}>Order ini pemeriksaan radiologi pertama pasien di rumah sakit ini.</Kosong>;
  }

  const baris = riwayat.map((dto) => ({ dto, item: toRadItem(dto) }));
  const sama = baris.filter((b) => b.item.modalitas.some((m) => detail.item.modalitas.includes(m)));
  const tampil = lingkup === "sama" ? sama : baris;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-3">
      <Segmen
        label="Saring riwayat"
        className="self-start"
        value={lingkup}
        onChange={setLingkup}
        opsi={[
          { value: "semua", label: "Semua", n: baris.length },
          { value: "sama", label: `Alat yang sama (${detail.item.modalitas.join(", ")})`, n: sama.length },
        ]}
      />
      {tampil.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">Belum ada pemeriksaan sebelumnya dengan alat yang sama.</p>}
      <ul className="flex flex-col gap-2">
        {tampil.map(({ dto, item }) => (
          <li key={dto.id}>
            <Collapsible open={buka === dto.id} onOpenChange={(v) => onBuka(v ? dto.id : null)} className="rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
              <CollapsibleTrigger className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left outline-none hover:bg-slate-50/70 focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex shrink-0 gap-1">{item.modalitas.map((m) => <KodeModalitas key={m} kode={m} />)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-900">{item.items.map((i) => i.nama).join(", ")}</span>
                  <span className="block text-[11px] text-muted-foreground tabular-nums">{fmtWaktu(dto.createdAt)} · {dto.unit}{item.radiolog && ` · ${item.radiolog}`}</span>
                </span>
                {item.kritis > 0 && <Badge className="h-5 rounded-full bg-rose-50 px-2 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200 ring-inset">Temuan kritis</Badge>}
                <Badge className={cn("hidden h-5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset sm:inline-flex", TAHAP[item.tahap].badge)}>{TAHAP[item.tahap].label}</Badge>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-slate-400 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
              </CollapsibleTrigger>
              <CollapsibleContent className="border-t border-slate-100 p-3.5">
                <LaporanLama dto={dto} onCetak={onCetak} />
              </CollapsibleContent>
            </Collapsible>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LaporanLama({ dto, onCetak }: { dto: RadOrderWorklistDTO; onCetak: (d: DataCetakRad) => void }) {
  const [muat, setMuat] = useState<{ hasil: RadResultDTO | null } | { galat: string } | null>(null);
  const rilis = !!dto.hasil?.validatedAt;

  useEffect(() => {
    if (!rilis) return;
    const ac = new AbortController();
    getRadResult(dto.id, ac.signal)
      .then((hasil) => { if (!ac.signal.aborted) setMuat({ hasil }); })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setMuat({ galat: e instanceof ApiError && e.status === 403 ? "Isi laporan hanya terbuka untuk dokter radiologi." : "Laporan gagal dimuat. Tutup lalu buka lagi baris ini." });
      });
    return () => ac.abort();
  }, [dto.id, rilis]);

  const hasil = muat && "hasil" in muat ? muat.hasil : null;
  return (
    <div className="flex flex-col gap-3">
      {!rilis ? <p className="text-xs text-muted-foreground">Laporan belum dirilis.</p>
        : muat === null ? <Skeleton className="h-28" />
          : "galat" in muat ? <p role="alert" className="text-xs text-rose-700">{muat.galat}</p>
            : hasil ? <IsiLaporan hasil={hasil} /> : <p className="text-xs text-muted-foreground">Isi laporan tidak ditemukan.</p>}
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline" size="xs" className={cn(SENTUH, "bg-white")}>
          <a href={`/ehis-care/radiologi/${dto.id}`} target="_blank" rel="noopener"><ExternalLink aria-hidden="true" />Buka order<span className="sr-only"> di tab baru</span></a>
        </Button>
        {hasil && <Button size="xs" className={SENTUH} onClick={() => onCetak({ order: dto, hasil })}><Printer aria-hidden="true" />Cetak hasil</Button>}
      </div>
    </div>
  );
}
