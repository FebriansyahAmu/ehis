import { useDialog } from "@/hooks/useDialog";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { BatalkanKunjunganDialog } from "./BatalkanKunjunganDialog";

export function usePembatalan(daftar: readonly KunjunganListItemDTO[], onBerubah: () => void) {
  const { isi, buka, ke, tampilkan, setBuka } = useDialog<KunjunganListItemDTO>();
  const kunjungan = isi && (daftar.find((k) => k.id === isi.id) ?? isi);

  return {
    batalkan: tampilkan,
    dialog: kunjungan && (
      <BatalkanKunjunganDialog
        key={ke}
        kunjungan={kunjungan}
        open={buka}
        onTutup={() => setBuka(false)}
        onBerubah={onBerubah}
      />
    ),
  };
}
