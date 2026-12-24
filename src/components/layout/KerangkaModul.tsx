import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const UBIN = ["a", "b", "c", "d"];
const BARIS = ["a", "b", "c", "d", "e", "f"];

export function KerangkaModul() {
  return (
    <div role="status" className="relative flex flex-col gap-4 p-4 sm:p-6">
      <span className="sr-only">Memuat halaman</span>
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {UBIN.map((u) => (
          <Skeleton key={u} className="h-20 rounded-xl" />
        ))}
      </div>
      <Card aria-hidden="true" className="gap-3 border-0 p-4 shadow-xs">
        {BARIS.map((b) => (
          <Skeleton key={b} className="h-10" />
        ))}
      </Card>
    </div>
  );
}
