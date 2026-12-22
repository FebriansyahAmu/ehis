import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/ui/utils";

interface Props {
  ikon: LucideIcon;
  judul: string;
  className?: string;
  children: ReactNode;
}

export function Pemberitahuan({ ikon: Ikon, judul, className, children }: Props) {
  return (
    <Alert
      role="note"
      className={cn(
        "rounded-2xl border-amber-300 bg-amber-50 p-5 text-amber-950 has-[>svg]:grid-cols-[1.5rem_1fr] [&>svg]:size-6",
        className,
      )}
    >
      <Ikon className="text-amber-700" aria-hidden />
      <AlertTitle className="line-clamp-none text-lg">{judul}</AlertTitle>
      <AlertDescription className="text-base text-amber-900">{children}</AlertDescription>
    </Alert>
  );
}
