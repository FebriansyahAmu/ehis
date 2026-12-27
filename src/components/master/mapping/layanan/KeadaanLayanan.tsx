import type { ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function KerangkaLayanan() {
  return (
    <div role="status" aria-label="Memuat layanan unit" className="flex min-h-96 flex-1 flex-col gap-3">
      <Skeleton className="h-16 rounded-2xl" />
      <Skeleton className="flex-1 rounded-2xl" />
    </div>
  );
}

export function LayananKosong({ judul, deskripsi, children }: { judul: string; deskripsi: string; children?: ReactNode }) {
  return (
    <Empty className="gap-3">
      <EmptyHeader>
        <EmptyTitle className="text-sm font-semibold">{judul}</EmptyTitle>
        <EmptyDescription className="text-xs">{deskripsi}</EmptyDescription>
      </EmptyHeader>
      {children}
    </Empty>
  );
}
