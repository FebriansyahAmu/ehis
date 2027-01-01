import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, MessageSquare, User } from "lucide-react";
import { elapsedSince, STATUS_CONFIG, URGENCY_CONFIG } from "@/components/shared/medical-records/konsultasi/konsultasiShared";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { KonsultasiUrgency } from "@/lib/schemas/konsultasi/konsultasi";
import { cn } from "@/lib/ui/utils";
import { alamatKonsultasi, LABEL_STATUS } from "./labelKonsultasi";

const SARING = ["Semua", "Terkirim", "Diterima"] as const;
type Saring = (typeof SARING)[number];

const urutan = ({ urgency, tanggalRequest, waktuRequest }: KonsultasiWorklistDTO): string =>
  `${KonsultasiUrgency.options.indexOf(urgency)} ${tanggalRequest} ${waktuRequest}`;

function KartuKonsultasi({ konsultasi: k }: { konsultasi: KonsultasiWorklistDTO }) {
  const urgensi = URGENCY_CONFIG[k.urgency];
  const status = STATUS_CONFIG[k.status];
  const idNama = `konsultasi-${k.id}`;
  return (
    <article
      aria-labelledby={idNama}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 ring-transparent transition-[box-shadow]",
        "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:hover]:shadow-md",
        k.status === "Terkirim" && "ring-sky-200",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[10px] font-semibold text-sky-800">{k.smfSingkatan}</span>
        <div className="min-w-0 flex-1">
          <h3 id={idNama} className="truncate text-[13px] font-semibold text-slate-900">
            <Link href={alamatKonsultasi(k.id)} className="outline-none after:absolute after:inset-0 after:rounded-xl">{k.pasienNama}</Link>
          </h3>
          <p className="truncate text-[11px] text-slate-600 tabular-nums">{k.noRM} · {HALAMAN_AREA[k.area].label}</p>
        </div>
        <span className={cn("inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[10px] font-semibold", urgensi.badge)}>{urgensi.label}</span>
      </header>
      <p className="line-clamp-2 flex-1 px-3.5 pt-2.5 text-xs text-slate-700">{k.situation}</p>
      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5 text-[11px]">
        <span className="min-w-0 truncate text-slate-600">{k.dokterKonsultan ? `Untuk ${k.dokterKonsultan}` : `Untuk SMF ${k.smfNama}`}</span>
        <span className={cn("ml-auto inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium", status.badge)}>
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", status.dot)} />
          {LABEL_STATUS[k.status]}
        </span>
      </div>
      <footer className="mt-3 flex items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-[11px] text-slate-600">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <User aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate"><span className="sr-only">Peminta </span>{k.dokterPeminta}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
          <Clock aria-hidden="true" className="size-3 text-slate-400" />
          {elapsedSince(k.tanggalRequest, k.waktuRequest)}
          <ChevronRight aria-hidden="true" className="size-3 text-slate-400" />
        </span>
      </footer>
    </article>
  );
}

export function DaftarKonsultasi({ items }: { items: readonly KonsultasiWorklistDTO[] }) {
  const [saring, setSaring] = useState<Saring>("Semua");
  const urut = useMemo(() => [...items].sort((a, b) => urutan(a).localeCompare(urutan(b))), [items]);
  const sesuai = (pilihan: Saring) => (pilihan === "Semua" ? urut : urut.filter(({ status }) => status === pilihan));
  const tampil = sesuai(saring);

  return (
    <div className="@container flex flex-col gap-3">
      <Segmen
        label="Saring status konsultasi"
        value={saring}
        onChange={setSaring}
        opsi={SARING.map((value) => ({
          value,
          label: value === "Semua" ? value : LABEL_STATUS[value],
          dot: value === "Semua" ? undefined : STATUS_CONFIG[value].dot,
          n: sesuai(value).length,
        }))}
      />
      {tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white p-8 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon"><MessageSquare aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{items.length === 0 ? "Tidak ada konsultasi aktif" : "Tidak ada konsultasi dengan status ini"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {items.length === 0 ? "Konsultasi yang ditujukan kepada Anda atau SMF Anda muncul di sini." : "Pilih status lain."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {tampil.map((k) => <li key={k.id}><KartuKonsultasi konsultasi={k} /></li>)}
        </ul>
      )}
    </div>
  );
}
