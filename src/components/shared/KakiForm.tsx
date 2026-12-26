import type { ReactNode } from "react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

interface Props {
  simpan: string;
  galat: string | null;
  memproses: boolean;
  terkunci?: boolean;
  batal?: ReactNode;
  className?: string;
}

export function KakiForm({ simpan, galat, memproses, terkunci = false, batal, className }: Props) {
  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      <p role="alert" className="mr-auto text-xs text-rose-700 empty:hidden">{galat}</p>
      {batal}
      <Button type="submit" size="xs" className={SENTUH} disabled={terkunci} aria-disabled={memproses}>
        {memproses && <Spinner aria-hidden="true" />}
        {simpan}
      </Button>
    </div>
  );
}
