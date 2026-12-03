"use client";

// Lencana atribut berkas Kemenkes IM (validcode · accpdx · asterisk · im) — shadcn Badge.
//   • "ringkas" (baris daftar): hanya yang menyimpang dari kode koding biasa — judul kategori,
//     bukan utama, asterisk, khas IM — supaya daftar tidak ramai.
//   • "lengkap" (header detail): semua flag yang dibawa sumber, termasuk "Valid koding".
// Flag absen (baris WHO) → tak ada lencana. Makna selalu tertulis, warna hanya penegas.

import { Asterisk, BadgeCheck, Ban, Flag, Heading } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import type { IcdItem } from "@/lib/master/icdMock";

type Nada = "emerald" | "slate" | "amber" | "sky" | "teal";

const NADA: Record<Nada, string> = {
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  sky: "bg-sky-50 text-sky-800 ring-sky-200",
  teal: "bg-teal-50 text-teal-800 ring-teal-200",
};

interface Lencana {
  key: string;
  label: string;
  title: string;
  icon: LucideIcon;
  nada: Nada;
}

export function daftarLencanaIm(item: Pick<IcdItem, "validCode" | "accPdx" | "asterisk" | "im">, lengkap: boolean): Lencana[] {
  const out: Lencana[] = [];
  if (item.validCode === true && lengkap)
    out.push({ key: "valid", label: "Valid koding", title: "validcode = 1 — boleh dipakai koding", icon: BadgeCheck, nada: "emerald" });
  if (item.validCode === false)
    out.push({ key: "judul", label: "Judul kategori", title: "validcode = 0 — judul/kategori, tidak untuk koding", icon: Heading, nada: "slate" });
  if (item.accPdx === false)
    out.push({ key: "pdx", label: "Bukan utama", title: "accpdx = N — tidak boleh jadi diagnosa/prosedur utama", icon: Ban, nada: "amber" });
  if (item.accPdx === true && lengkap)
    out.push({ key: "pdx", label: "Boleh utama", title: "accpdx = Y — boleh jadi diagnosa/prosedur utama", icon: BadgeCheck, nada: "emerald" });
  if (item.asterisk === true)
    out.push({ key: "ast", label: "Asterisk", title: "asterisk = 1 — kode manifestasi (*)", icon: Asterisk, nada: "sky" });
  if (item.im === true)
    out.push({ key: "im", label: "Khas IM", title: "im = 1 — kode tambahan/modifikasi Indonesia", icon: Flag, nada: "teal" });
  return out;
}

export default function AtributImBadges({
  item, varian = "ringkas", className,
}: {
  item: Pick<IcdItem, "validCode" | "accPdx" | "asterisk" | "im">;
  varian?: "ringkas" | "lengkap";
  className?: string;
}) {
  const lencana = daftarLencanaIm(item, varian === "lengkap");
  if (lencana.length === 0) return null;
  const kecil = varian === "ringkas";
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {lencana.map((l) => {
        const Ikon = l.icon;
        return (
          <Badge
            key={l.key}
            variant="outline"
            title={l.title}
            className={cn(
              "rounded-md border-0 ring-1 ring-inset",
              kecil ? "px-1 py-0 text-[9px] [&>svg]:size-2.5" : "px-1.5 py-0 text-[10px] [&>svg]:size-3",
              NADA[l.nada],
            )}
          >
            <Ikon aria-hidden="true" />
            {l.label}
          </Badge>
        );
      })}
    </span>
  );
}
