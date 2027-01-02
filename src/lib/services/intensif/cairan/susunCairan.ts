import { balansHari } from "@/lib/cairan/balans";
import { cairanPerJam, type SumberCairan } from "@/lib/cairan/perJam";
import { belumTercatat, type CatatanPemberian, type TerapiMasuk } from "@/lib/cairan/terapiMasuk";
import { lajuUrine, urineKurang, type LajuUrine } from "@/lib/cairan/urine";
import type { BarisTerapiMasuk } from "@/lib/dal/intensif/terapiMasukDal";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import type { CairanLembarDTO, LajuUrineDTO } from "@/lib/schemas/intensif/cairan";

const JAM_MS = 3_600_000;

export interface BahanCairan {
  sumber: SumberCairan<IOEntryDTO>;
  tanggal: string;
  rentang: { mulaiAt: Date; akhirAt: Date };
  kini: Date;
  terapi: readonly BarisTerapiMasuk[];
  obat: readonly string[];
  tandaiKurang: boolean;
}

type IsiTerapi = { mlPerJam?: number; volumeMl?: number } | null;

function nilaiPemberian(jenisTerapi: string, { jenis, data }: BarisTerapiMasuk["catatan"][number], instruksi: IsiTerapi): number | null {
  const isi = data as IsiTerapi;
  if (jenisTerapi === "Transfusi") return isi?.volumeMl ?? null;
  return isi?.mlPerJam ?? (jenis === "Mulai" ? instruksi?.mlPerJam ?? null : null);
}

export const keTerapiMasuk = ({ jenis, instruksi, catatan }: BarisTerapiMasuk): TerapiMasuk => ({
  jenis: jenis as TerapiMasuk["jenis"],
  catatan: catatan.map((c) => ({
    jenis: c.jenis as CatatanPemberian["jenis"], pada: c.waktu.getTime(), nilai: nilaiPemberian(jenis, c, instruksi as IsiTerapi),
  })),
});

export function susunCairan({ sumber, tanggal, rentang, kini, terapi, obat, tandaiKurang }: BahanCairan): Omit<CairanLembarDTO, "target" | "bolehTarget"> {
  const mulai = rentang.mulaiAt.getTime();
  const akhir = Math.min(rentang.akhirAt.getTime(), kini.getTime());
  const berlaku = sumber.entri.filter(({ batal }) => !batal).map(({ kategori, pada, volume, asal }) => ({ kategori, pada: Date.parse(pada), volume, asal }));
  const hari = balansHari(sumber, tanggal);
  const keLajuDTO = (laju: LajuUrine): LajuUrineDTO => ({ ...laju, pada: new Date(laju.pada).toISOString(), kurang: tandaiKurang && urineKurang(laju) });
  const laju = lajuUrine(berlaku.filter(({ kategori }) => kategori === "Urine"), hari.iwlHari.dasar.beratBadan).filter(({ pada }) => pada >= mulai);
  const lajuPadaJam = (jam: number) => laju.findLast(({ pada }) => Math.floor((pada - mulai) / JAM_MS) === jam);

  return {
    jam: cairanPerJam(sumber, tanggal).map((satu, i) => {
      const terakhir = lajuPadaJam(i);
      return { ...satu, balans: hari.tercatat ? satu.balans : null, laju: terakhir ? keLajuDTO(terakhir) : null };
    }),
    hari,
    laju: laju.length > 0 ? keLajuDTO(laju[laju.length - 1]) : null,
    belumTercatat: belumTercatat(terapi.map(keTerapiMasuk), berlaku, { mulai, akhir }, obat),
  };
}
