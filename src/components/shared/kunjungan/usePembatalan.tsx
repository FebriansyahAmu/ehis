import { useDialog } from "@/hooks/useDialog";
import { BatalkanKunjunganDialog, type KunjunganDibatalkan } from "./BatalkanKunjunganDialog";

export function usePembatalan(daftar: readonly KunjunganDibatalkan[], onBerubah: () => void) {
  const { isi, buka, ke, tampilkan, setBuka } = useDialog<KunjunganDibatalkan>();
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
