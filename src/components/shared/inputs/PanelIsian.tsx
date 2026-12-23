import type { ComponentProps, SyntheticEvent } from "react";
import { PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/ui/utils";

const tahanDiPanel = (e: SyntheticEvent) => e.stopPropagation();

export function PanelIsian({ className, ...props }: ComponentProps<typeof PopoverContent>) {
  return (
    <PopoverContent
      align="start"
      sideOffset={6}
      collisionPadding={8}
      onWheel={tahanDiPanel}
      onTouchMove={tahanDiPanel}
      className={cn(
        "z-60 rounded-2xl border-slate-200/80 bg-white p-3.5 shadow-xl shadow-slate-900/10 ring-1 ring-black/5 motion-reduce:data-[state=closed]:animate-none motion-reduce:data-[state=open]:animate-none",
        className,
      )}
      {...props}
    />
  );
}
