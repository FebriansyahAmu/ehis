import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/ui/utils";

export interface AtributMedan {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

export function Medan({
  id,
  label,
  galat,
  ket,
  className,
  children,
}: {
  id: string;
  label: string;
  galat?: string | null;
  ket?: ReactNode;
  className?: string;
  children: (atribut: AtributMedan) => ReactNode;
}) {
  const ketId = `${id}-ket`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label id={`${id}-label`} htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children({
        id,
        "aria-invalid": galat ? true : undefined,
        "aria-describedby": galat || ket ? ketId : undefined,
      })}
      {(galat || ket) && (
        <p id={ketId} className={cn("text-[11px]", galat ? "text-rose-700" : "text-muted-foreground")}>
          {galat || ket}
        </p>
      )}
    </div>
  );
}
