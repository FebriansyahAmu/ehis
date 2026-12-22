"use client";

// Pintasan halaman modul antrean. `info` = keadaan terkini halaman itu, menggantikan keterangan bakunya.

import { useId } from "react";
import Link from "next/link";
import { Activity, BookMarked, ChevronRight, ListChecks, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { BARIS_TAUTAN } from "./berandaUi";

const MENU = [
  { href: "/ehis-antrian/antrean", ikon: ListChecks, label: "Antrean list", ket: "Buka loket, panggil, dan terima pasien" },
  { href: "/ehis-antrian/monitoring", ikon: Activity, label: "Monitoring", ket: "Waktu pelayanan yang dikirim ke BPJS" },
  { href: "/ehis-antrian/pengaturan", ikon: SlidersHorizontal, label: "Pengaturan", ket: "Loket, poli, hak akses, jadwal dokter" },
  { href: "/ehis-antrian/referensi", ikon: BookMarked, label: "Referensi", ket: "Poli HFIS dan kapasitas Mobile JKN" },
] as const satisfies readonly { href: string; ikon: LucideIcon; label: string; ket: string }[];

export type TautanMenu = (typeof MENU)[number]["href"];

export function MenuAntrean({ info }: { info: Partial<Record<TautanMenu, string>> }) {
  const id = useId();
  return (
    <Card className={KARTU}>
      <nav aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-2 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Menu antrean" deskripsi="Halaman kerja dan pengaturan modul ini" />
        <ul className="grid gap-x-2 px-2 @lg:grid-cols-2 @4xl:grid-cols-4">
          {MENU.map(({ href, ikon: Ikon, label, ket }) => (
            <li key={href}>
              <Item asChild size="sm" className={BARIS_TAUTAN}>
                <Link href={href}>
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-700"
                  >
                    <Ikon className="size-4" />
                  </span>
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle className="text-xs font-semibold">{label}</ItemTitle>
                    <ItemDescription className="line-clamp-1 text-[11px] tabular-nums">{info[href] ?? ket}</ItemDescription>
                  </ItemContent>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </Link>
              </Item>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  );
}
