import { TOMBOL_BAHAYA } from "@/components/antrean/shared/antreanUi";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";

interface Props {
  judul: string;
  deskripsi: string;
  aksi: string;
  onHapus: () => Promise<void>;
  onTutup: () => void;
}

export function DialogHapus({ judul, deskripsi, aksi, onHapus, onTutup }: Props) {
  const { memproses, galat, jalankan } = useAksi();

  async function hapus() {
    if (await jalankan(onHapus)) onTutup();
  }

  return (
    <AlertDialog open onOpenChange={(buka) => !buka && !memproses && onTutup()}>
      <AlertDialogContent data-accent="emerald" className="gap-3 p-5 sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-sm">{judul}</AlertDialogTitle>
          <AlertDialogDescription className="text-xs/relaxed">{deskripsi}</AlertDialogDescription>
        </AlertDialogHeader>
        <p role="alert" className="text-xs text-rose-700 empty:hidden">{galat}</p>
        <AlertDialogFooter className="flex-row justify-end">
          <AlertDialogCancel size="xs" variant="ghost">Batal</AlertDialogCancel>
          <Button type="button" size="xs" aria-disabled={memproses} onClick={() => void hapus()} className={TOMBOL_BAHAYA}>
            {memproses && <Spinner aria-hidden="true" />}
            {aksi}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
