import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

export function TombolLanjut({ kosong, menambah, onMuat }: { kosong: boolean; menambah: boolean; onMuat: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 text-center">
      {kosong && <p className="text-xs text-muted-foreground">Belum ada yang cocok di kunjungan terbaru. Kunjungan yang lebih lama belum diperiksa.</p>}
      <Button
        type="button"
        variant="secondary"
        size="xs"
        onClick={onMuat}
        aria-disabled={menambah}
        className={cn(SENTUH, "aria-disabled:cursor-wait aria-disabled:opacity-60")}
      >
        {menambah && <Spinner aria-hidden="true" className="size-3" />}
        {menambah ? "Memuat…" : kosong ? "Cari di kunjungan yang lebih lama" : "Muat lagi"}
      </Button>
    </div>
  );
}
