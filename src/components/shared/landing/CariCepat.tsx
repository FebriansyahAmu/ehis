import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function CariCepat({ label, nilai, onUbah }: { label: string; nilai: string; onUbah: (nilai: string) => void }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
      <Input
        type="search"
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        placeholder={label}
        aria-label={label}
        autoComplete="off"
        className="h-8 bg-white pl-8 text-xs md:text-xs"
      />
    </div>
  );
}
