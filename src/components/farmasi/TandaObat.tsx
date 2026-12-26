import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";

const TANDA = "h-4 rounded px-1 text-[10px] font-semibold";

export function TandaObat({ isHAM = false, isNarPsi = false }: { isHAM?: boolean; isNarPsi?: boolean }) {
  return (
    <>
      {isHAM && <Badge className={cn(TANDA, "bg-rose-600 text-white")}>HAM</Badge>}
      {isNarPsi && <Badge className={cn(TANDA, "bg-slate-700 text-white")}>Narkotika/psikotropika</Badge>}
    </>
  );
}
