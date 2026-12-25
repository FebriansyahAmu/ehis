import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { TombolBuangIsian } from "./TombolBuangIsian";

export function TombolBatal({ berubah, isian, disabled, onBatal }: {
  berubah: boolean;
  isian: string;
  disabled?: boolean;
  onBatal: () => void;
}) {
  const className = cn(SENTUH, "bg-white");

  return berubah ? (
    <TombolBuangIsian judul="Buang isian yang belum disimpan?" isian={[isian]} variant="outline" className={className} disabled={disabled} onBuang={onBatal}>
      Batal
    </TombolBuangIsian>
  ) : (
    <Button type="button" variant="outline" size="xs" className={className} disabled={disabled} onClick={onBatal}>Batal</Button>
  );
}
