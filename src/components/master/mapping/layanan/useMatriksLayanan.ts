import { useCallback, useRef, useState } from "react";
import { useKirim } from "@/hooks/useKirim";
import type { Ambil } from "@/hooks/useMuat";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import { muatMatriksLayanan, ubahLayanan } from "@/lib/api/master/layananUnit/matriks";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { kebalikan, susunPeta, terapkan, type Peta } from "@/lib/master/layananUnit/peta";
import { jumlahSel, type BarisLayananDTO, type PerubahanLayananInput, type RuanganLayananDTO } from "@/lib/schemas/master/layananUnit/matriks";
import { toast } from "@/lib/ui/toastStore";
import type { LayananUnit } from "./layananShared";
import { unitCategory } from "./layananShared";

export type RuanganLayanan = RuanganLayananDTO & Pick<LayananUnit, "category">;

export interface MatriksLayanan {
  ruangan: RuanganLayanan[];
  baris: BarisLayananDTO[];
  peta: Peta;
  waktu: number;
}

export interface PerubahanTerakhir {
  boleh: boolean;
  jumlah: number;
  balik: PerubahanLayananInput | null;
}

const ingatan = makeIngatan<MatriksLayanan>({ maks: 1 });

const ambil: Ambil<MatriksLayanan> = async (signal, lama) => {
  const { ruangan, baris } = await muatMatriksLayanan(signal);
  return {
    ruangan: ruangan.map((r) => ({ ...r, category: unitCategory(r.tipe) })),
    baris,
    peta: susunPeta(baris, lama?.peta),
    waktu: Date.now(),
  };
};

export function useMatriksLayanan() {
  const { data, terkini, galat, muat, segarkan, ganti } = useMuatIngat(ingatan, "matriks", ambil);
  const perluMuat = useRef(false);
  const [terakhir, setTerakhir] = useState<PerubahanTerakhir | null>(null);
  useSegarSaatTerlihat(terkini, segarkan);

  const samakan = useCallback(async () => {
    if (!perluMuat.current) return;
    perluMuat.current = false;
    await muat();
  }, [muat]);
  const { tampil, sibuk, kirim } = useKirim({ data, terkini, muat: samakan });

  const ubah = useCallback(
    async (perubahan: PerubahanLayananInput) => {
      const pasang = (m: MatriksLayanan): MatriksLayanan => ({ ...m, peta: terapkan(m.peta, perubahan) });
      const gagal = await kirim(async ({ ruangan }) => {
        perluMuat.current = true;
        const { baris } = await ubahLayanan(perubahan);
        if (baris.length > 0) setTerakhir({ boleh: perubahan.boleh, jumlah: jumlahSel(baris), balik: kebalikan({ boleh: perubahan.boleh, baris }, ruangan) });
        perluMuat.current = terkini.current === null || ganti(pasang(terkini.current));
      }, pasang);
      if (gagal) toast.error("Perubahan belum tersimpan", gagal);
    },
    [kirim, terkini, ganti],
  );

  const urungkan = useCallback(() => {
    if (terakhir?.balik) void ubah(terakhir.balik);
  }, [terakhir, ubah]);

  return { matriks: tampil, galat, sibuk, muat, ubah, terakhir, urungkan };
}
