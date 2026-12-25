import { useId, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { BarisResep } from "./isianResep";

export function KonfirmasiHam({ obat, onSetuju, onBatal }: {
  obat: readonly BarisResep[];
  onSetuju: () => void;
  onBatal: () => void;
}) {
  const id = useId();
  const [diperiksa, setDiperiksa] = useState(false);

  return (
    <AlertDialog open onOpenChange={(buka) => !buka && onBatal()}>
      <AlertDialogContent className="z-80 gap-3 p-5 sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-sm text-slate-900">Periksa ganda obat risiko tinggi</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-xs/relaxed">
              <p>Resep ini memuat obat risiko tinggi (HAM):</p>
              <ul className="mt-1 list-disc pl-4 text-slate-900">
                {obat.map((b) => (
                  <li key={b.id}>
                    <span className="font-medium">{b.namaObat}</span> {[b.dosis, b.signa].filter(Boolean).join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-start gap-2">
          <Checkbox id={id} checked={diperiksa} onCheckedChange={(v) => setDiperiksa(v === true)} className="mt-0.5" />
          <Label htmlFor={id} className="text-xs/relaxed font-normal text-slate-800">
            Obat, dosis, dan aturan pakainya sudah diperiksa ulang bersama petugas lain.
          </Label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel size="xs">Periksa lagi</AlertDialogCancel>
          <AlertDialogAction size="xs" disabled={!diperiksa} onClick={onSetuju} className="bg-rose-700 text-white hover:bg-rose-800">
            Kirim resep
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
