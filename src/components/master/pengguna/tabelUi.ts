import { cn } from "@/lib/ui/utils";

export const KEPALA = "border-b border-slate-100 px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground";

export const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle text-xs group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);

export const BARIS = cn(
  "group relative transition-colors hover:bg-slate-50 has-[[data-regang]:focus-visible]:bg-emerald-50",
  "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
);

export const SEL_NAMA = cn(SEL, "text-left font-normal @max-3xl:col-span-2 @max-3xl:pr-8 @max-3xl:before:hidden");
export const SEL_AKSI = cn(SEL, "text-right @max-3xl:before:hidden");
export const TABEL = "w-full border-collapse @max-3xl:block";
export const KEPALA_TABEL = "@max-3xl:sr-only";
export const ISI_TABEL = "@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2";
export const NAMA_REGANG =
  "cursor-pointer rounded-sm text-left text-[13px] font-semibold text-slate-900 outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring";
