import { useCallback, useState } from "react";
import { IsianBatch, idBatch } from "@/components/farmasi/batch/IsianBatch";
import { barisAwal, galatIsianBatch, toBatch } from "@/components/farmasi/batch/barisBatch";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import { konfirmasiPendampingPenggantian, listPendampingPenggantian } from "@/lib/api/farmasi/penggantian";
import type { TroliBerlebihDTO, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";

type Troli = TroliPerluDigantiDTO | TroliBerlebihDTO;

export function useBatchBerpendamping(
  uid: string, { resepItemId, saranBatch, jumlah }: Troli, { dijaga, perlu, hariIni }: { dijaga: boolean; perlu: number; hariIni: string | null },
) {
  const [baris, setBaris] = useState(() => barisAwal(saranBatch, jumlah));
  const { bukti, catat } = useBuktiPetugas(resepItemId);
  const galatBatch = dijaga && perlu > 0 ? galatIsianBatch(baris, perlu, hariIni) : null;
  const galatPetugas = dijaga && !bukti ? "Petugas pendamping belum mengonfirmasi" : null;
  return {
    baris, setBaris, bukti, catat, galatBatch, galatPetugas,
    kurang: [[galatBatch, idBatch(`${uid}-batch`)], [galatPetugas, `${uid}-petugas`]] as const,
    isian: { batch: dijaga ? toBatch(baris) : [], buktiPendamping: dijaga ? bukti?.bukti : undefined },
  };
}

export function BatchBerpendamping({ uid, troli: { resepItemId, namaObat, satuan, batchStok }, perlu, jaga, diperiksa }: {
  uid: string;
  troli: Troli;
  perlu: number;
  jaga: ReturnType<typeof useBatchBerpendamping>;
  diperiksa: boolean;
}) {
  const ambil = useCallback((signal: AbortSignal) => listPendampingPenggantian(resepItemId, signal), [resepItemId]);
  return (
    <>
      <IsianBatch
        id={`${uid}-batch`} namaObat={namaObat} satuan={satuan} perlu={perlu}
        baris={jaga.baris} stok={batchStok} onUbah={jaga.setBaris} galat={diperiksa ? jaga.galatBatch : null}
      />
      <KonfirmasiPetugasKedua
        id={`${uid}-petugas`}
        label="Petugas pendamping"
        ket="Dahulukan petugas Farmasi. Perawat, bidan, atau dokter hanya bila tidak ada petugas Farmasi lain"
        kosong="Belum ada petugas lain yang punya akun aktif"
        galat={diperiksa ? jaga.galatPetugas : null}
        ambil={ambil}
        konfirmasi={(input) => konfirmasiPendampingPenggantian(resepItemId, input)}
        bukti={jaga.bukti}
        onBukti={jaga.catat}
      />
    </>
  );
}
