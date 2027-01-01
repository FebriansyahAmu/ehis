import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { PRIORITAS, TINGKAT_PRIORITAS, type Prioritas } from "@/lib/intensif/kriteria/penilaian";

const OPSI = TINGKAT_PRIORITAS.map((tingkat) => ({
  nilai: String(tingkat),
  label: `${tingkat}. ${PRIORITAS[tingkat].label}`,
  ket: PRIORITAS[tingkat].arti,
}));

export function PilihPrioritas({ nilai, onUbah, galat }: { nilai: Prioritas | null; onUbah: (prioritas: Prioritas) => void; galat?: string }) {
  return (
    <PilihanIsian
      judul="Prioritas"
      opsi={OPSI}
      nilai={nilai === null ? null : String(nilai)}
      onUbah={(v) => {
        const tingkat = TINGKAT_PRIORITAS.find((t) => String(t) === v);
        if (tingkat) onUbah(tingkat);
      }}
      galat={galat}
      kolom="grid-cols-1"
    />
  );
}
