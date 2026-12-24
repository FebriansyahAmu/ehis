import { Spinner } from "@/components/ui/spinner";

export function LayarMemuat({ label = "Memuat halaman" }: { label?: string }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-50">
      <Spinner aria-label={label} className="size-6 text-slate-400 motion-reduce:animate-none" />
    </div>
  );
}
