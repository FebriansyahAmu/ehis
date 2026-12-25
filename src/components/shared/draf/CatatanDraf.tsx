import type { ReactNode } from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";

export function CatatanDraf({
  children, aksi, onAksi, className,
}: {
  children: ReactNode;
  aksi: string;
  onAksi: () => void;
  className?: string;
}) {
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950", className)}>
      <History aria-hidden="true" className="size-3.5 shrink-0 text-amber-700" />
      <p className="min-w-0 flex-1 basis-48">{children}</p>
      <Button type="button" variant="outline" size="xs" onClick={onAksi} className="border-amber-300 bg-white">
        {aksi}
      </Button>
    </div>
  );
}
