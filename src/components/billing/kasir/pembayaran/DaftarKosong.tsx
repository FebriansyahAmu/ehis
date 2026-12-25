import type { LucideIcon } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export function DaftarKosong({ ikon: Ikon, judul, ket }: { ikon: LucideIcon; judul: string; ket: string }) {
  return (
    <Empty className="gap-2 rounded-xl bg-white p-6 ring-1 ring-slate-200 md:p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Ikon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle className="text-sm">{judul}</EmptyTitle>
        <EmptyDescription className="text-xs/relaxed">{ket}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
