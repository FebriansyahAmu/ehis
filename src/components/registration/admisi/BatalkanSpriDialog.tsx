import { Ban } from "lucide-react";
import { Catatan, TOMBOL_BAHAYA } from "@/components/antrean/shared/antreanUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { cancelSpri, type SpriDTO } from "@/lib/api/spri/spri";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";

export function BatalkanSpriDialog({ spri, onTutup, onBatal }: {
  spri: SpriDTO;
  onTutup: () => void;
  onBatal: () => void;
}) {
  const { memproses, galat, jalankan } = useAksi();

  async function batalkan() {
    if (!(await jalankan(() => cancelSpri(spri.id)))) return;
    toast.success("SPRI dibatalkan", spri.namaPasien);
    onBatal();
  }

  return (
    <AlertDialog open onOpenChange={(buka) => !buka && !memproses && onTutup()}>
      <AlertDialogContent data-accent="rose" className="gap-3 rounded-xl border-0 p-5 sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-sm font-semibold text-slate-900">Batalkan SPRI {spri.namaPasien}?</AlertDialogTitle>
          <AlertDialogDescription className="text-xs/relaxed">
            No. RM {spri.noRM}, {spri.noKunjungan}. SPRI ini hilang dari daftar admisi
            {spri.noReferensi ? ` dan No. referensi ${spri.noReferensi} dihapus di BPJS` : ""}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {spri.bed && (
          <Catatan nada="amber">
            Pasien tetap memegang {spri.bed.ruanganNama} bed {spri.bed.bedKode}. Bila tidak jadi dirawat, minta dokter IGD mengubah data kepulangannya supaya bed itu dilepas.
          </Catatan>
        )}
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{galat}</p>
        <AlertDialogFooter>
          <AlertDialogCancel size="xs" disabled={memproses} className={SENTUH}>Kembali</AlertDialogCancel>
          <Button size="xs" aria-disabled={memproses} onClick={() => void batalkan()} className={cn(SENTUH, TOMBOL_BAHAYA)}>
            {memproses ? <Spinner aria-hidden="true" /> : <Ban aria-hidden="true" />}
            {memproses ? "Membatalkan…" : "Batalkan SPRI"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
