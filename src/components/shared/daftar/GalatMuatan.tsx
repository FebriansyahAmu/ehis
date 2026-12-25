import { GalatSederhana } from "@/components/shared/GalatMuat";

interface Props {
  sebutan: string;
  adaData: boolean;
  galat: string | null;
  onUlang: () => void;
}

export function GalatMuatan({ sebutan, adaData, galat, onUlang }: Props) {
  if (!galat) return null;
  return (
    <GalatSederhana
      judul={adaData ? "Belum bisa diperbarui. Yang tampil data terakhir" : `${sebutan} belum bisa dimuat`}
      pesan={galat}
      onUlang={onUlang}
    />
  );
}
