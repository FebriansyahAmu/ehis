import { useRef } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function KonfirmasiBuang({
  judul, isian, labelBuang = "Buang isian", onBuang, onBatal, onSesudahBuang,
}: {
  judul: string;
  isian: readonly string[];
  labelBuang?: string;
  onBuang: () => void;
  onBatal: () => void;
  onSesudahBuang?: () => void;
}) {
  const dibuang = useRef(false);

  return (
    <AlertDialog open onOpenChange={(buka) => !buka && onBatal()}>
      <AlertDialogContent
        data-accent="emerald"
        className="z-80 gap-3 p-5 sm:max-w-sm"
        onCloseAutoFocus={(e) => {
          if (!dibuang.current || !onSesudahBuang) return;
          e.preventDefault();
          onSesudahBuang();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="text-sm text-slate-900">{judul}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-xs/relaxed">
              <p>Isian ini belum disimpan dan akan hilang:</p>
              <ul className="mt-1 list-disc pl-4 text-slate-900">
                {[...new Set(isian)].map((nama) => (
                  <li key={nama}>{nama}</li>
                ))}
              </ul>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="xs">Lanjut mengisi</AlertDialogCancel>
          <AlertDialogAction
            size="xs"
            onClick={() => {
              dibuang.current = true;
              onBuang();
            }}
            className="bg-rose-700 text-white hover:bg-rose-800"
          >
            {labelBuang}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
