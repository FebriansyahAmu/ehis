import { Select } from "@/components/shared/inputs/Select";
import type { DepoFarmasi } from "./useDepoFarmasi";

function petunjuk({ adaData, memuat, pilihan }: DepoFarmasi): string {
  if (!adaData) return memuat ? "Memuat depo…" : "Depo belum dimuat";
  return pilihan.length > 0 ? "Pilih depo" : "Belum ada depo aktif";
}

export function PilihDepo({ depo, onPilih }: { depo: DepoFarmasi; onPilih: (nama: string) => void }) {
  return (
    <Select
      value={depo.tujuan?.nama ?? ""}
      onChange={onPilih}
      options={depo.pilihan.map((d) => d.nama)}
      placeholder={petunjuk(depo)}
      className="h-7 min-w-40 py-0"
    />
  );
}
