import { BedSingle, Building2, DoorOpen, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/ui/utils";
import { countAllBeds, isRSRoot, type AnyNode } from "./ruanganShared";

interface Ubin {
  ikon: LucideIcon;
  warna: string;
  label: string;
  nilai: number;
  ket: string;
}

function susunUbin(nodes: AnyNode[]): Ubin[] {
  const unit = nodes.filter((n) => n.type === "Organization" && !isRSRoot(n));
  const ruangan = nodes.filter((n) => n.type === "Location");
  const unitAktif = unit.filter((n) => n.type === "Organization" && n.active).length;
  const bedAktif = ruangan.flatMap((n) => n.beds).filter((b) => b.status === "active").length;

  return [
    { ikon: Building2, warna: "bg-teal-100 text-teal-700", label: "Unit / Departemen", nilai: unit.length, ket: `${unitAktif} aktif` },
    { ikon: DoorOpen, warna: "bg-sky-100 text-sky-700", label: "Ruangan", nilai: ruangan.length, ket: "di semua unit" },
    { ikon: BedSingle, warna: "bg-amber-100 text-amber-700", label: "Bed terdaftar", nilai: countAllBeds(nodes), ket: `${bedAktif} aktif` },
  ];
}

export function RingkasanRuangan({ nodes }: { nodes: AnyNode[] }) {
  return (
    <dl className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3">
      {susunUbin(nodes).map(({ ikon: Ikon, warna, label, nilai, ket }) => (
        <Card key={label} className="flex-row items-center gap-3 rounded-2xl p-3.5">
          <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", warna)}>
            <Ikon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <dt className="text-[11px] font-medium text-slate-600">{label}</dt>
            <dd className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl leading-none font-bold text-slate-900 tabular-nums">{nilai}</span>
              <span className="text-[11px] text-slate-600">{ket}</span>
            </dd>
          </div>
        </Card>
      ))}
    </dl>
  );
}
