import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { PertemuanDTO, PertemuanInput } from "@/lib/schemas/batasTerapi/pertemuan";

export const PERTEMUAN_KOSONG: PertemuanInput = { waktu: "", peserta: "", informasi: "", pertanyaan: "", keputusan: "", berikutnya: "" };

export const DRAF_PERTEMUAN = jenisDraf<IsianBerdasar<PertemuanInput>>("pertemuan-keluarga", "Catatan pertemuan keluarga");

export interface JadwalBerikutnya {
  pada: string;
  lewat: boolean;
}

export function jadwalBerikutnya(pertemuan: readonly PertemuanDTO[], kini: number): JadwalBerikutnya | null {
  const [terakhir] = pertemuan.toSorted((a, b) => Date.parse(b.waktu) - Date.parse(a.waktu));
  return terakhir?.berikutnyaAt ? { pada: terakhir.berikutnyaAt, lewat: Date.parse(terakhir.berikutnyaAt) < kini } : null;
}
