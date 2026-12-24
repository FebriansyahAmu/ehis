import { useDialog } from "@/hooks/useDialog";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { BatalkanKunjunganDialog } from "./BatalkanKunjunganDialog";

export function usePembatalan(daftar: readonly KunjunganListItemDTO[], onBerubah: () => void) {
  const { isi, buka, ke, tampilkan, setBuka } = useDialog<KunjunganListItemDTO>();
  const cari = (id: string) => daftar.find((k) => k.id === id);
  const kunjungan = isi && (cari(isi.id) ?? isi);

  return {
    batalkan: (id: string) => {
      const dipilih = cari(id);
      if (dipilih) tampilkan(dipilih);
    },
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
