import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";

const NADA = {
  aksen: "bg-primary/10 text-primary",
  emerald: "bg-emerald-100 text-emerald-700",
  sky: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-700",
  rose: "bg-rose-100 text-rose-700",
  slate: "bg-slate-100 text-slate-600",
};

const SOROT = {
  amber: { ubin: "bg-amber-50 ring-amber-300/80", hover: "hover:bg-amber-100/60", nilai: "text-amber-900", teks: "text-amber-900", titik: "bg-amber-500", denyut: "bg-amber-400" },
  rose: { ubin: "bg-rose-50 ring-rose-300/80", hover: "hover:bg-rose-100/60", nilai: "text-rose-900", teks: "text-rose-900", titik: "bg-rose-500", denyut: "bg-rose-400" },
};

export interface IsiUbin {
  label: string;
  ikon: LucideIcon;
  nada: keyof typeof NADA;
  nilai: ReactNode;
  ket: ReactNode;
  bawah?: ReactNode;
  sorot?: keyof typeof SOROT | null;
  utama?: boolean;
  dipilih?: boolean;
  petunjuk?: string;
  onPilih?: () => void;
}

function UbinRingkasan({ label, ikon: Ikon, nada, nilai, ket, bawah, sorot, utama, dipilih, petunjuk, onPilih }: IsiUbin) {
  const sorotan = sorot ? SOROT[sorot] : null;
  const gaya = cn(
    "flex h-full w-full flex-col rounded-xl p-3 text-left shadow-xs ring-1 ring-inset",
    sorotan?.ubin ?? cn("bg-white", utama ? "ring-primary/20" : "ring-transparent"),
    onPilih && ["transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", sorotan?.hover ?? "hover:bg-slate-50"],
    dipilih && "ring-2 ring-primary",
  );
  const isi = (
    <>
      <span className="flex w-full items-center gap-2">
        <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", NADA[nada])}>
          <Ikon className="size-3.5" />
        </span>
        <span className={cn("min-w-0 text-[11px] leading-tight font-medium", sorotan?.teks ?? "text-muted-foreground")}>{label}</span>
        {sorotan && (
          <span aria-hidden="true" className="relative ml-auto flex size-2 shrink-0">
            <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden", sorotan.denyut)} />
            <span className={cn("relative inline-flex size-2 rounded-full", sorotan.titik)} />
          </span>
        )}
      </span>
      <span className={cn("mt-2 w-full truncate text-xl leading-tight font-semibold tracking-tight tabular-nums", sorotan?.nilai)}>{nilai}</span>
      <span className={cn("mt-0.5 w-full truncate text-[11px] tabular-nums", sorotan?.teks ?? "text-muted-foreground")}>{ket}</span>
      {bawah && <span className="mt-2 w-full">{bawah}</span>}
    </>
  );

  if (!onPilih) return <div className={gaya}>{isi}</div>;
  return <button type="button" onClick={onPilih} aria-pressed={dipilih} title={petunjuk} className={gaya}>{isi}</button>;
}

export function DeretUbin({ judul, ubin, siap = true }: { judul: string; ubin: readonly IsiUbin[]; siap?: boolean }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="@container">
      <h2 id={id} className="sr-only">{judul}</h2>
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {ubin.map((u) => (
          <li key={u.label} className="first:col-span-2 @2xl:first:col-span-1">
            {siap ? <UbinRingkasan {...u} /> : <Skeleton className="h-24 rounded-xl bg-white" />}
          </li>
        ))}
      </ul>
    </section>
  );
}
