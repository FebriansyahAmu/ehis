import { cn } from "@/lib/ui/utils";

export const ID_ISI = "main-content";

export function LompatKeIsi() {
  return (
    <a
      href={`#${ID_ISI}`}
      className={cn(
        "sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white",
        "focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-slate-900 focus:shadow-md focus:ring-2 focus:ring-emerald-600",
      )}
    >
      Lompat ke isi halaman
    </a>
  );
}
