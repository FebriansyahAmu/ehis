import { useCallback, useRef, useState } from "react";
import { useKirim } from "@/hooks/useKirim";
import type { Ambil } from "@/hooks/useMuat";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import { muatMatriks, ubahMatriks, type AlamatMatriks } from "@/lib/api/master/matriks/matriks";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { JenisBaris } from "@/lib/master/matriks/jenis";
import { kebalikan, susunPeta, terapkan, type Peta } from "@/lib/master/matriks/peta";
import { jumlahSel, type BarisMatriksDTO, type PerubahanMatriks, type RuanganMatriksDTO } from "@/lib/schemas/master/matriks/matriks";
import { toast } from "@/lib/ui/toastStore";
import { unitCategory, type UnitCategory } from "../kolom/kategoriRuangan";

export interface RuanganMatriks extends RuanganMatriksDTO {
  category: UnitCategory;
}

export interface Matriks {
  ruangan: RuanganMatriks[];
  baris: BarisMatriksDTO[];
  peta: Peta;
  waktu: number;
}

export interface PerubahanTerakhir {
  jenis: JenisBaris;
  boleh: boolean;
  jumlah: number;
  balik: PerubahanMatriks | null;
}

const ingatan = makeIngatan<Matriks>({ maks: 2 });

const makeAmbil =
  (alamat: AlamatMatriks): Ambil<Matriks> =>
  async (signal, lama) => {
    const { ruangan, baris } = await muatMatriks(alamat, signal);
    return {
      ruangan: ruangan.map((r) => ({ ...r, category: unitCategory(r.tipe) })),
      baris,
      peta: susunPeta(baris, lama?.peta),
      waktu: Date.now(),
    };
  };

const AMBIL: Record<AlamatMatriks, Ambil<Matriks>> = {
  "/master/layanan-unit": makeAmbil("/master/layanan-unit"),
  "/master/ketersediaan-farmasi": makeAmbil("/master/ketersediaan-farmasi"),
};

export function useMatriks(alamat: AlamatMatriks) {
  const { data, terkini, galat, muat, segarkan, ganti } = useMuatIngat(ingatan, alamat, AMBIL[alamat]);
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
    async (perubahan: PerubahanMatriks) => {
      const pasang = (m: Matriks): Matriks => ({ ...m, peta: terapkan(m.peta, perubahan) });
      const gagal = await kirim(async ({ ruangan }) => {
        perluMuat.current = true;
        const { baris } = await ubahMatriks(alamat, perubahan);
        if (baris.length > 0) {
          const { boleh } = perubahan;
          setTerakhir({ jenis: baris[0].jenis, boleh, jumlah: jumlahSel(baris), balik: kebalikan({ boleh, baris }, ruangan) });
        }
        perluMuat.current = terkini.current === null || ganti(pasang(terkini.current));
      }, pasang);
      if (gagal) toast.error("Perubahan belum tersimpan", gagal);
    },
    [alamat, kirim, terkini, ganti],
  );

  const urungkan = useCallback(() => {
    if (terakhir?.balik) void ubah(terakhir.balik);
  }, [terakhir, ubah]);

  return { matriks: tampil, galat, sibuk, muat, ubah, terakhir, urungkan };
}
