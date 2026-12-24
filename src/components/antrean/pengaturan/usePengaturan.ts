import { useCallback } from "react";
import { useCan } from "@/components/auth/Can";
import { useKirim, type Kirim } from "@/hooks/useKirim";
import { useMuat } from "@/hooks/useMuat";
import { listDepo, listPoliAntrean, listPos } from "@/lib/api/antrean/pengaturan";
import { sesiLoket } from "@/lib/api/antrean/sesiLoket";
import type { DepoDTO, PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

export interface DataPengaturan {
  pos: PosDTO[];
  poli: PoliAntreanDTO[];
  depo: DepoDTO[];
  sesi: SesiLoketDTO[];
}

export interface IzinPengaturan {
  buat: boolean;
  ubah: boolean;
  hapus: boolean;
}

export interface PropsPengaturan {
  data: DataPengaturan;
  kirim: Kirim<DataPengaturan>;
  boleh: IzinPengaturan;
}

export function usePengaturan() {
  const can = useCan();
  const lihatAdmisi = can("antrean.loket", "read");
  const lihatFarmasi = can("antrean.farmasi", "read");
  const ambil = useCallback(
    async (signal: AbortSignal): Promise<DataPengaturan> => {
      const [pos, poli, depo, admisi, farmasi] = await Promise.all([
        listPos(signal),
        listPoliAntrean(signal),
        listDepo(signal),
        lihatAdmisi ? sesiLoket.Admisi.list(signal) : [],
        lihatFarmasi ? sesiLoket.Farmasi.list(signal) : [],
      ]);
      return { pos, poli, depo, sesi: [...admisi, ...farmasi] };
    },
    [lihatAdmisi, lihatFarmasi],
  );
  const muatan = useMuat(ambil);
  const { tampil, sibuk, kirim } = useKirim(muatan);
  const boleh: IzinPengaturan = {
    buat: can("antrean.pengaturan", "create"),
    ubah: can("antrean.pengaturan", "update"),
    hapus: can("antrean.pengaturan", "delete"),
  };
  return { data: tampil, galat: muatan.galat, memuat: muatan.memuat || sibuk, muat: muatan.muat, kirim, boleh };
}
