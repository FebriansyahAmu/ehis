import { CircleCheck } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFokusAsal } from "@/hooks/useFokusAsal";
import type { UserListItemDTO } from "@/lib/api/users";
import { cn } from "@/lib/ui/utils";

export interface SandiBaru {
  akun: UserListItemDTO;
  sandi: string;
  akunBaru: boolean;
}

export function DialogSandiBaru({ hasil, buka, onBuka }: { hasil: SandiBaru; buka: boolean; onBuka: (buka: boolean) => void }) {
  const fokusAsal = useFokusAsal();
  const { akun, sandi, akunBaru } = hasil;
  return (
    <Dialog open={buka} onOpenChange={onBuka}>
      <DialogContent {...fokusAsal} data-accent="emerald" onInteractOutside={(e) => e.preventDefault()} className="rounded-xl border-0 p-5 sm:max-w-sm">
        <DialogHeader className="items-center gap-2 text-center sm:text-center">
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CircleCheck className="size-6" />
          </span>
          <DialogTitle className="text-sm font-semibold">{akunBaru ? "Akun dibuat" : "Kata sandi diganti"}</DialogTitle>
          <DialogDescription className="text-xs/relaxed">
            Sampaikan langsung kepada {akun.namaTampil}. Kata sandi ini tidak bisa dilihat lagi sesudah ditutup.
          </DialogDescription>
        </DialogHeader>
        <dl className="divide-y divide-slate-200/70 rounded-xl bg-slate-50 px-3 text-xs">
          {[
            { label: "Username", nilai: akun.username },
            { label: "Kata sandi", nilai: sandi },
          ].map(({ label, nilai }) => (
            <div key={label} className="flex items-center gap-2 py-2">
              <dt className="w-20 shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 flex-1 text-sm font-semibold break-all text-slate-900">{nilai}</dd>
              <CopyValueButton value={nilai} label={label.toLowerCase()} />
            </div>
          ))}
        </dl>
        <DialogFooter className="sm:justify-center">
          <Button type="button" size="xs" onClick={() => onBuka(false)} className={cn(SENTUH, TOMBOL_UTAMA)}>
            Sudah disampaikan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
