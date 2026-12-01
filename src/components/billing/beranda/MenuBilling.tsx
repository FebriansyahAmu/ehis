"use client";

// Kartu "Menu Billing": pintasan halaman modul per grup, HANYA yang boleh dibuka pengguna (izin
// halaman tujuan — aturan sama dengan guard server). Tiap entri = SATU tautan (seluruh baris bisa
// diklik). Halaman yang belum dibangun cukup disebut sebagai teks di bawah, bukan kartu mati.
// Komponen shadcn: Card · Item.

import { useId } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { useCan } from "@/components/auth/Can";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "./berandaUi";
import { MENU_BILLING, MENU_SEGERA } from "./berandaBillingShared";

export default function MenuBilling({ info }: { info?: Partial<Record<string, string>> }) {
  const id = useId();
  const can = useCan();
  const grup = MENU_BILLING.map((g) => ({ ...g, item: g.item.filter((m) => can(m.izin.resource, m.izin.action)) })).filter(
    (g) => g.item.length > 0,
  );
  if (grup.length === 0) return null;

  return (
    <Card className={KARTU}>
      <nav aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Menu billing" deskripsi="Halaman billing dan klaim yang bisa Anda buka" />
        <div className="flex flex-col gap-3 px-2">
          {grup.map((g) => (
            <div key={g.grup} className="flex flex-col gap-0.5">
              <h3 className="px-2 text-[11px] font-medium text-muted-foreground">{g.grup}</h3>
              <ul className="flex flex-col">
                {g.item.map((m) => {
                  const Ikon = m.icon;
                  const ket = info?.[m.href];
                  return (
                    <li key={m.href}>
                      <Item
                        asChild
                        size="sm"
                        className="group flex-nowrap gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-600"
                      >
                        <Link href={m.href}>
                          <span
                            aria-hidden="true"
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-700"
                          >
                            <Ikon className="size-4" />
                          </span>
                          <ItemContent className="min-w-0 gap-0">
                            <ItemTitle className="text-xs font-semibold">{m.label}</ItemTitle>
                            <ItemDescription className="line-clamp-1 text-[11px]">{m.ket}</ItemDescription>
                          </ItemContent>
                          {ket && <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{ket}</span>}
                          <ChevronRight
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </Link>
                      </Item>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <p className="px-2 text-[11px] text-muted-foreground">
            <span className="font-medium">Segera hadir:</span> {MENU_SEGERA.join(" · ")}
          </p>
        </div>
      </nav>
    </Card>
  );
}
