import { useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LabelTab } from "@/lib/tab-kerja/labelTab";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { cn } from "@/lib/ui/utils";

export function ItemTab({
  label: { utama, rinci, ikon: Ikon }, url, aktif, berdraf, lencana, onTutup, ref,
}: {
  label: LabelTab;
  url: string;
  aktif: boolean;
  berdraf: boolean;
  lencana: ReactNode;
  onTutup: (() => void) | null;
  ref: Ref<HTMLAnchorElement>;
}) {
  const [didekati, setDidekati] = useState(false);

  const tekan = (e: KeyboardEvent) => {
    if (e.key !== "Delete" || !onTutup) return;
    e.preventDefault();
    onTutup();
  };

  return (
    <li
      className={cn(
        "group flex max-w-56 min-w-36 items-center rounded-md transition-colors motion-reduce:transition-none",
        aktif ? "bg-slate-100" : "hover:bg-slate-50",
      )}
    >
      <Button
        asChild
        variant="ghost"
        size="xs"
        className={cn(
          "h-9 min-w-0 flex-1 justify-start gap-2 font-normal hover:bg-transparent focus-visible:ring-2 focus-visible:ring-emerald-600",
          aktif ? "font-medium text-slate-900" : "text-slate-600",
        )}
      >
        <Link
          ref={ref}
          href={url}
          prefetch={didekati && !aktif ? null : false}
          aria-current={aktif ? "page" : undefined}
          aria-keyshortcuts={onTutup ? "Delete" : undefined}
          onPointerEnter={() => setDidekati(true)}
          onFocus={() => setDidekati(true)}
          onKeyDown={tekan}
        >
          <Ikon aria-hidden="true" className={cn("size-4", aktif ? "text-emerald-700" : "text-slate-400")} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate">{utama}</span>
              {berdraf && <TandaDraf />}
              {lencana}
            </span>
            {rinci && <span className="truncate text-[11px] font-normal text-slate-500 tabular-nums">{rinci}</span>}
          </span>
        </Link>
      </Button>
      {onTutup && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          tabIndex={aktif ? 0 : -1}
          aria-label={`Tutup tab ${utama}`}
          onClick={onTutup}
          className={cn(
            "mr-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-emerald-600",
            !aktif && "pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100",
          )}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
