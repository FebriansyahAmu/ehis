import { useId } from "react";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/ui/utils";
import { AturanStruk } from "../shared/AturanStruk";

export function StrukTab() {
  const id = useId();
  return (
    <Card className={cn(KARTU, "max-w-2xl")}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-4 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Struk nomor antrean"
          deskripsi="Hanya berlaku di komputer ini. Perubahan langsung tersimpan."
        />
        <div className="flex flex-col gap-4 px-4">
          <AturanStruk ukuran="meja" />
        </div>
        <p className="mx-4 border-t border-slate-100 pt-3 text-xs/relaxed text-muted-foreground">
          Cetak otomatis dipakai di anjungan dan saat petugas farmasi memberi nomor. Nomor poli di loket dan cetak
          ulang tetap memakai tombol, dengan lebar kertas yang sama. Atur juga di tiap komputer lain yang mencetak
          struk.
        </p>
      </section>
    </Card>
  );
}
