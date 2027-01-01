import type { RingkasVitalDTO } from "@/lib/schemas/observation";
import { localYmd } from "@/lib/time/localTime";
import { angkaVital, bacaVital, waktuLain } from "@/lib/vital/bacaan";
import { fmtDate } from "../cpptShared";

export function ttvSnippet({ terkini, terakhir }: Pick<RingkasVitalDTO, "terkini" | "terakhir">): string | null {
  if (!terkini || !terakhir) return null;
  const badanHariIni = (ukuran: "beratBadan" | "tinggiBadan") => {
    const waktu = terkini.waktu[ukuran];
    return waktu && localYmd(waktu) === terakhir.tanggal ? angkaVital(terkini.vitalSigns[ukuran]) : null;
  };
  const [berat, tinggi] = [badanHariIni("beratBadan"), badanHariIni("tinggiBadan")];
  const ukuran = bacaVital(terkini).flatMap(({ singkat, nilai, satuan, rinci, alasan, waktu }) => {
    if (nilai === null) return alasan ? [`${singkat} tidak dinilai (${alasan.toLowerCase()})`] : [];
    const isi = `${singkat} ${nilai}${satuan && !/^[/%°]/.test(satuan) ? " " : ""}${satuan}`;
    const lama = waktuLain(waktu, terakhir.waktuObservasi);
    const catatan = [rinci, lama && `diukur ${lama}`].filter(Boolean);
    return [catatan.length > 0 ? `${isi} (${catatan.join(", ")})` : isi];
  });
  const badan = [
    berat && `BB ${berat} kg`,
    tinggi && `TB ${tinggi} cm`,
  ].filter(Boolean);
  return `TTV ${fmtDate(terakhir.tanggal)} ${terakhir.jam}: ${[...ukuran, ...badan].join(", ")}.`;
}
